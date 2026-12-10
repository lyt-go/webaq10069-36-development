/*!
 * 交接核验 · 共享台账运行时（零依赖 Node ESM）
 *
 * 两种用法：
 *  1. 作为 Vite 插件中间件挂到 `npm run dev` / `vite preview`（见 frontend/vite.config.ts），
 *     前端同源调用 /api/handover/*，多个浏览器工作位（BrowserContext）共享同一份派发/撤回状态；
 *  2. 独立运行 `node backend/handover-server.mjs`（或 npm run handover:api），
 *     同时提供 /api/handover/* 与 frontend/public、frontend/dist 的静态发布服务。
 *
 * 运行期数据写入 backend/runtime/（已在 .gitignore 的 /backend/runtime/ 中排除）：
 *   handover-doc.json       状态文档 + 发布页上报的追加事件
 *   handover-events.jsonl   事件逐条追加日志（只追加，便于审计）
 */
import http from 'node:http'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, renameSync, appendFileSync, existsSync, statSync, createReadStream } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = path.resolve(__dirname, '..')
const WORKSPACE_ROOT = path.resolve(__dirname, '..', '..')
const PUBLIC_DIR = path.join(FRONTEND_DIR, 'public')
const DIST_DIR = path.join(FRONTEND_DIR, 'dist')
const RUNTIME_DIR = path.join(WORKSPACE_ROOT, 'backend', 'runtime')
const DOC_FILE = path.join(RUNTIME_DIR, 'handover-doc.json')
const EVENTS_JSONL = path.join(RUNTIME_DIR, 'handover-events.jsonl')
const SEED_FILE = path.join(FRONTEND_DIR, 'src', 'handover', 'seed.json')

const MAX_BODY_BYTES = 4 * 1024 * 1024

function ensureRuntimeDir() {
  mkdirSync(RUNTIME_DIR, { recursive: true })
}

function loadSeed() {
  return JSON.parse(readFileSync(SEED_FILE, 'utf8'))
}

function freshDoc() {
  return { state: loadSeed(), events: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
}

function readDoc() {
  try {
    const doc = JSON.parse(readFileSync(DOC_FILE, 'utf8'))
    if (doc && doc.state && Array.isArray(doc.events)) return doc
    const doc2 = freshDoc()
    writeDoc(doc2)
    return doc2
  } catch {
    const doc = freshDoc()
    writeDoc(doc)
    return doc
  }
}

function writeDoc(doc) {
  ensureRuntimeDir()
  doc.updatedAt = new Date().toISOString()
  const tmp = `${DOC_FILE}.tmp-${process.pid}-${createHash('sha1').update(String(Date.now())).digest('hex').slice(0, 8)}`
  writeFileSync(tmp, JSON.stringify(doc, null, 2), 'utf8')
  renameSync(tmp, DOC_FILE)
}

function appendEventLog(event) {
  ensureRuntimeDir()
  appendFileSync(EVENTS_JSONL, JSON.stringify(event) + '\n', 'utf8')
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  })
  res.end(body)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error('请求体过大'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      if (!raw) return resolve(null)
      try {
        resolve(JSON.parse(raw))
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

/**
 * Connect/Vite 中间件：只处理 /api/handover 前缀，其余请求交给 next()。
 */
export function handoverApiMiddleware() {
  return async function handoverApiMiddleware(req, res, next) {
    const url = new URL(req.url || '/', 'http://localhost')
    const pathname = url.pathname
    if (!pathname.startsWith('/api/handover')) {
      next?.()
      return
    }

    try {
      if (pathname === '/api/handover/ping' && req.method === 'GET') {
        sendJson(res, 200, { ok: true, service: 'chunk-station-handover', mode: 'shared-ledger', time: new Date().toISOString() })
        return
      }

      if (pathname === '/api/handover/doc' && req.method === 'GET') {
        const doc = readDoc()
        sendJson(res, 200, { state: doc.state, events: doc.events })
        return
      }

      if (pathname === '/api/handover/state' && req.method === 'PUT') {
        const body = await readBody(req)
        if (!body || body.version !== 1 || !Array.isArray(body.dispatches)) {
          sendJson(res, 400, { ok: false, message: 'state 不符合交接台账结构' })
          return
        }
        const doc = readDoc()
        doc.state = body
        writeDoc(doc)
        sendJson(res, 200, { ok: true, updatedAt: doc.updatedAt })
        return
      }

      if (pathname === '/api/handover/events' && req.method === 'POST') {
        const body = await readBody(req)
        const incoming = Array.isArray(body) ? body : body ? [body] : []
        const doc = readDoc()
        let accepted = 0
        for (const event of incoming) {
          if (!event || typeof event !== 'object') continue
          if (!event.id) event.id = `EVT-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
          if (!event.at) event.at = new Date().toISOString()
          if (!doc.events.some((item) => item.id === event.id)) {
            doc.events.push(event)
            appendEventLog(event)
            accepted += 1
          }
        }
        writeDoc(doc)
        sendJson(res, 200, { ok: true, accepted, total: doc.events.length })
        return
      }

      if (pathname === '/api/handover/reset' && req.method === 'POST') {
        const doc = freshDoc()
        writeDoc(doc)
        sendJson(res, 200, { ok: true, message: '交接台账已重置为种子场景' })
        return
      }

      sendJson(res, 404, { ok: false, message: `未知交接 API：${req.method} ${pathname}` })
    } catch (error) {
      sendJson(res, 500, { ok: false, message: error instanceof Error ? error.message : String(error) })
    }
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
}

function safeJoin(rootDir, requestPath) {
  const decoded = decodeURIComponent(requestPath.split('?')[0])
  const target = path.normalize(path.join(rootDir, decoded))
  if (target !== rootDir && !target.startsWith(rootDir + path.sep)) return null
  return target
}

function serveStatic(req, res, next) {
  const url = new URL(req.url || '/', 'http://localhost')
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    next?.()
    return
  }
  // 优先构建产物（含 /handover SPA 路由），再回退 public（releases 静态发布）。
  const candidates = [DIST_DIR, PUBLIC_DIR]
  for (const rootDir of candidates) {
    if (!existsSync(rootDir)) continue
    let filePath = safeJoin(rootDir, url.pathname)
    if (!filePath) continue
    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html')
    }
    if (existsSync(filePath) && statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase()
      res.writeHead(200, { 'Content-Type': MIME[ext] ?? 'application/octet-stream' })
      if (req.method === 'HEAD') res.end()
      else createReadStream(filePath).pipe(res)
      return
    }
  }
  // SPA 回退到 dist/index.html（仅当构建存在）。
  const indexFile = path.join(DIST_DIR, 'index.html')
  if (existsSync(indexFile)) {
    res.writeHead(200, { 'Content-Type': MIME['.html'] })
    createReadStream(indexFile).pipe(res)
    return
  }
  next?.()
}

/** 独立服务器：API + 静态发布/前端构建，默认端口 5180。 */
export function startHandoverServer(port = Number(process.env.HANDOVER_PORT || 5180)) {
  const apiMiddleware = handoverApiMiddleware()
  const server = http.createServer((req, res) => {
    apiMiddleware(req, res, () => serveStatic(req, res, () => {
      sendJson(res, 404, { ok: false, message: 'not found' })
    }))
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      console.log(`[handover] 共享台账 API + 发布静态服务：http://127.0.0.1:${port}`)
      console.log(`[handover] 台账文件：${DOC_FILE}`)
      resolve(server)
    })
  })
}

// 直接运行时启动独立服务器（被 import 时不启动）。
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startHandoverServer().catch((error) => {
    console.error(error)
    process.exit(1)
  })
}
