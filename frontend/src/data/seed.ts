import type { EntryRow } from './types'

// 示例数据：模块之间通过模块路径、分片编号、版号等字段建立关联关系
export const SEED_ROWS: Record<string, EntryRow[]> = {
  "module": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "模块路径": "/src/views/Dashboard.vue", "导出符号": "export default Dashboard; export type DashboardProps", "依赖数量": 12,
      "登记编号": "MODU-0001", "负责人": "张三", "生效版本": "2.3.0", "附注": "主仪表盘模块，依赖图表库"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": false,
      "模块路径": "/src/components/DataTable.vue", "导出符号": "export default DataTable; export type ColumnDef", "依赖数量": 8,
      "登记编号": "MODU-0002", "负责人": "李四", "生效版本": "2.3.0", "附注": "通用表格组件，被多个页面引用"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "模块路径": "/src/utils/request.ts", "导出符号": "export function request; export type RequestConfig", "依赖数量": 3,
      "登记编号": "MODU-0003", "负责人": "王五", "生效版本": "2.2.1", "附注": "HTTP请求封装，基于axios"
    },
    {
      "id": 4, "status": "已撤回", "pending": false, "abnormal": true,
      "模块路径": "/src/composables/useAuth.ts", "导出符号": "export function useAuth; export type AuthState", "依赖数量": 156,
      "登记编号": "MODU-0004", "负责人": "张三", "生效版本": "2.1.0", "附注": "认证逻辑overload依赖过多，需拆分"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "模块路径": "/src/stores/cart.ts", "导出符号": "export function useCartStore", "依赖数量": 42,
      "登记编号": "MODU-0005", "负责人": "李四", "生效版本": "2.4.0-beta1", "附注": "模块入口状态管理，依赖量大待优化"
    }
  ],
  "split": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "策略名称": "路由级分割", "分割依据": "按路由懒加载拆分主页面", "产出数量": 12,
      "登记编号": "SPLI-0001", "负责人": "张三", "生效版本": "2.3.0", "附注": "初始策略，产出12个异步chunk"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "策略名称": "公共库提取", "分割依据": "将react/react-dom/vue等框架库提取为vendor", "产出数量": 3,
      "登记编号": "SPLI-0002", "负责人": "王五", "生效版本": "2.2.0", "附注": "vendor拆分，预计节省CDN带宽"
    },
    {
      "id": 3, "status": "待确认", "pending": true, "abnormal": false,
      "策略名称": "组件级按需", "分割依据": "超过50KB的组件按需加载", "产出数量": 28,
      "登记编号": "SPLI-0003", "负责人": "李四", "生效版本": "2.4.0-beta1", "附注": "组件级拆包策略，大面积铺开"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "策略名称": "CSS独立拆分", "分割依据": "将全局CSS与组件CSS分别打包", "产出数量": 5,
      "登记编号": "SPLI-0004", "负责人": "张三", "生效版本": "2.3.0", "附注": "CSS资源拆分，减少首次加载"
    },
    {
      "id": 5, "status": "已撤回", "pending": false, "abnormal": true,
      "策略名称": "自动拆分实验", "分割依据": "AI自动化拆分策略测试", "产出数量": 210,
      "登记编号": "SPLI-0005", "负责人": "赵六", "生效版本": "2.5.0-alpha", "附注": "产出数超200上限，策略无效回滚"
    }
  ],
  "imports": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "源模块": "/src/views/Dashboard.vue", "目标模块": "/src/components/DataTable.vue", "导入方式": "静态导入",
      "登记编号": "IMPO-0001", "负责人": "张三", "生效版本": "2.3.0", "附注": "Dashboard -> DataTable 直接依赖"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "源模块": "/src/views/Dashboard.vue", "目标模块": "/src/utils/request.ts", "导入方式": "静态导入",
      "登记编号": "IMPO-0002", "负责人": "张三", "生效版本": "2.3.0", "附注": "Dashboard使用HTTP请求工具"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "源模块": "/src/components/DataTable.vue", "目标模块": "/src/utils/request.ts", "导入方式": "条件导入",
      "登记编号": "IMPO-0003", "负责人": "李四", "生效版本": "2.3.0", "附注": "DataTable条件导入request(分页场景)"
    },
    {
      "id": 4, "status": "草稿", "pending": true, "abnormal": false,
      "源模块": "/src/stores/cart.ts", "目标模块": "/src/composables/useAuth.ts", "导入方式": "动态导入",
      "登记编号": "IMPO-0004", "负责人": "李四", "生效版本": "2.4.0-beta1", "附注": "模块入口动态引用认证模块"
    },
    {
      "id": 5, "status": "待确认", "pending": true, "abnormal": false,
      "源模块": "/src/views/Dashboard.vue", "目标模块": "/src/stores/cart.ts", "导入方式": "懒加载",
      "登记编号": "IMPO-0005", "负责人": "王五", "生效版本": "2.4.0-beta1", "附注": "Dashboard懒加载模块入口store"
    }
  ],
  "shared": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "抽离模块": "/src/utils/request.ts", "复用次数": 8, "抽离体积": "128KB",
      "登记编号": "SHAR-0001", "负责人": "王五", "生效版本": "2.2.0", "附注": "HTTP工具模块被8个页面复用"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "抽离模块": "/src/components/DataTable.vue", "复用次数": 15, "抽离体积": "256KB",
      "登记编号": "SHAR-0002", "负责人": "李四", "生效版本": "2.3.0", "附注": "DataTable在15个页面中被引用"
    },
    {
      "id": 3, "status": "草稿", "pending": true, "abnormal": false,
      "抽离模块": "/src/composables/useAuth.ts", "复用次数": 45, "抽离体积": "512KB",
      "登记编号": "SHAR-0003", "负责人": "张三", "生效版本": "2.1.0", "附注": "认证模块超高复用但有待确认"
    },
    {
      "id": 4, "status": "待确认", "pending": true, "abnormal": false,
      "抽离模块": "/src/composables/useTheme.ts", "复用次数": 3, "抽离体积": "32KB",
      "登记编号": "SHAR-0004", "负责人": "赵六", "生效版本": "2.4.0-beta1", "附注": "主题管理模块，复用较少"
    },
    {
      "id": 5, "status": "已确认", "pending": false, "abnormal": false,
      "抽离模块": "/src/utils/format.ts", "复用次数": 120, "抽离体积": "64KB",
      "登记编号": "SHAR-0005", "负责人": "李四", "生效版本": "2.2.0", "附注": "格式化工具库，极高复用率"
    }
  ],
  "vendor": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "库名": "vue", "版号": "3.5.13", "按需状态": "全量引入",
      "登记编号": "VEND-0001", "负责人": "张三", "生效版本": "2.3.0", "附注": "Vue3主框架，CDN绑定版本"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "库名": "axios", "版号": "1.7.9", "按需状态": "按需引入",
      "登记编号": "VEND-0002", "负责人": "王五", "生效版本": "2.2.0", "附注": "HTTP客户端，仅请求模块使用"
    },
    {
      "id": 3, "status": "待确认", "pending": true, "abnormal": false,
      "库名": "lodash-es", "版号": "4.17.21", "按需状态": "按需引入",
      "登记编号": "VEND-0003", "负责人": "李四", "生效版本": "2.3.0", "附注": "工具函数库，ESModule版本"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "库名": "echarts", "版号": "5.6.0", "按需状态": "CDN外链",
      "登记编号": "VEND-0004", "负责人": "赵六", "生效版本": "2.3.0", "附注": "图表库通过CDN引入避免打包"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "库名": "pinia", "版号": "2.3.1", "按需状态": "全量引入",
      "登记编号": "VEND-0005", "负责人": "李四", "生效版本": "2.4.0-beta1", "附注": "状态管理库升级检查中"
    },
    {
      "id": 6, "status": "已确认", "pending": false, "abnormal": false,
      "库名": "chunk-station-old-workbench", "版号": "3.4.21", "按需状态": "全量引入",
      "登记编号": "VEND-HO-OLD-WB", "负责人": "张三", "生效版本": "HJ-0001", "附注": "交接号HJ-0001旧锁发布·旧工作台应用脚本许可已经领用（/releases/old）"
    },
    {
      "id": 7, "status": "已确认", "pending": false, "abnormal": false,
      "库名": "chunk-station-old-album", "版号": "3.4.21", "按需状态": "按需引入",
      "登记编号": "VEND-HO-OLD-ALBUM", "负责人": "李四", "生效版本": "HJ-0001", "附注": "交接号HJ-0001旧版图册许可已经领用：图册desk.js首开、沿线profile.js点击取得"
    },
    {
      "id": 8, "status": "已确认", "pending": false, "abnormal": false,
      "库名": "chunk-station-new-workbench", "版号": "3.5.13", "按需状态": "全量引入",
      "登记编号": "VEND-HO-NEW-WB", "负责人": "张三", "生效版本": "HJ-0001", "附注": "交接号HJ-0001更换依赖后按新锁构建的新工作台发布（/releases/new）"
    },
    {
      "id": 9, "status": "已确认", "pending": false, "abnormal": false,
      "库名": "chunk-station-new-album", "版号": "3.5.13", "按需状态": "按需引入",
      "登记编号": "VEND-HO-NEW-ALBUM", "负责人": "李四", "生效版本": "HJ-0001", "附注": "交接号HJ-0001新版同名图册；新工作位须自行打开新版图册取证"
    }
  ],
  "entry": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "入口路径": "/dashboard", "挂载路由": "/dashboard", "首次加载": "首次加载",
      "登记编号": "ENTR-0001", "负责人": "张三", "生效版本": "2.3.0", "附注": "主入口，全量预加载"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "入口路径": "/settings", "挂载路由": "/settings/:tab", "首次加载": "懒加载",
      "登记编号": "ENTR-0002", "负责人": "王五", "生效版本": "2.2.0", "附注": "设置页懒加载，含子路由"
    },
    {
      "id": 3, "status": "待确认", "pending": true, "abnormal": false,
      "入口路径": "/cart", "挂载路由": "/cart", "首次加载": "按需加载",
      "登记编号": "ENTR-0003", "负责人": "李四", "生效版本": "2.4.0-beta1", "附注": "模块入口入口，需确认加载策略"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "入口路径": "/login", "挂载路由": "/login", "首次加载": "预加载",
      "登记编号": "ENTR-0004", "负责人": "张三", "生效版本": "2.3.0", "附注": "登录页预加载，确保快速响应"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "入口路径": "/reports/chunk", "挂载路由": "/reports/chunk-analysis", "首次加载": "懒加载",
      "登记编号": "ENTR-0005", "负责人": "赵六", "生效版本": "2.5.0-alpha", "附注": "拆包报告入口，新添页面"
    },
    {
      "id": 6, "status": "已确认", "pending": false, "abnormal": false,
      "入口路径": "/releases/old/index.html", "挂载路由": "/releases/old/desk.html", "首次加载": "首次加载",
      "登记编号": "ENTR-HO-OLD", "负责人": "张三", "生效版本": "HJ-0001", "附注": "交接号HJ-0001旧发布入口，派发DSP-HJ0001-OLD核对工作台首开/图册首开/点击沿线"
    },
    {
      "id": 7, "status": "已确认", "pending": false, "abnormal": false,
      "入口路径": "/releases/new/index.html", "挂载路由": "/releases/new/desk.html", "首次加载": "按需加载",
      "登记编号": "ENTR-HO-NEW", "负责人": "李四", "生效版本": "HJ-0001", "附注": "交接号HJ-0001新发布入口，派发DSP-HJ0001-NEW；新工作位自行打开新版图册"
    }
  ],
  "dynamic": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "目标模块": "/src/views/Settings.vue", "导入条件": "用户点击菜单-设置", "触发方式": "路由切换",
      "登记编号": "DYNA-0001", "负责人": "王五", "生效版本": "2.2.0", "附注": "点击设置菜单时动态加载"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "目标模块": "/src/views/ChartPanel.vue", "导入条件": "滚动到图表区域可见", "触发方式": "IntersectionObserver",
      "登记编号": "DYNA-0002", "负责人": "赵六", "生效版本": "2.3.0", "附注": "图表面板滚动到可见时加载"
    },
    {
      "id": 3, "status": "待确认", "pending": true, "abnormal": false,
      "目标模块": "/src/components/CartDrawer.vue", "导入条件": "鼠标hover模块入口图标超过200ms", "触发方式": "事件驱动",
      "登记编号": "DYNA-0003", "负责人": "李四", "生效版本": "2.4.0-beta1", "附注": "鼠标悬停触发模块入口预加载"
    },
    {
      "id": 4, "status": "草稿", "pending": true, "abnormal": false,
      "目标模块": "/src/views/ExportModal.vue", "导入条件": "用户点击导出按钮", "触发方式": "按钮点击",
      "登记编号": "DYNA-0004", "负责人": "张三", "生效版本": "2.3.0", "附注": "导出弹窗按需加载"
    },
    {
      "id": 5, "status": "已确认", "pending": false, "abnormal": false,
      "目标模块": "/src/components/FeedbackWidget.vue", "导入条件": "页面加载完成后延迟3秒", "触发方式": "延时加载",
      "登记编号": "DYNA-0005", "负责人": "赵六", "生效版本": "2.3.0", "附注": "延迟加载反馈组件，不影响首屏"
    }
  ],
  "size": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "分片编号": "SIZE-0001", "压缩前": "512KB", "压缩后": "156KB",
      "登记编号": "SIZE-0001", "负责人": "张三", "生效版本": "2.3.0", "附注": "Dashboard主chunk体积记录"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "分片编号": "SIZE-0002", "压缩前": "320KB", "压缩后": "89KB",
      "登记编号": "SIZE-0002", "负责人": "王五", "生效版本": "2.2.0", "附注": "Settings页面体积偏大"
    },
    {
      "id": 3, "status": "待确认", "pending": true, "abnormal": false,
      "分片编号": "SIZE-0003", "压缩前": "768KB", "压缩后": "210KB",
      "登记编号": "SIZE-0003", "负责人": "李四", "生效版本": "2.4.0-beta1", "附注": "模块入口体积800K高预警"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "分片编号": "SIZE-0004", "压缩前": "128KB", "压缩后": "42KB",
      "登记编号": "SIZE-0004", "负责人": "赵六", "生效版本": "2.3.0", "附注": "登录页体积较小，加载快速"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "分片编号": "SIZE-0005", "压缩前": "2.5MB", "压缩后": "1.8MB",
      "登记编号": "SIZE-0005", "负责人": "张三", "生效版本": "2.5.0-alpha", "附注": "新拆包报告页面超大，需紧急处理"
    }
  ],
  "dead": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "文件路径": "/src/utils/legacy/oldParser.ts", "函数名": "parseV1Config", "引用链": "无引用",
      "登记编号": "DEAD-0001", "负责人": "王五", "生效版本": "2.2.0", "附注": "V1配置解析器已废弃"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "文件路径": "/src/components/DeprecatedModal.vue", "函数名": "showOldConfirm", "引用链": "App.vue -> onMount -> showOldConfirm",
      "登记编号": "DEAD-0002", "负责人": "李四", "生效版本": "2.3.0", "附注": "已废弃的确认弹窗组件"
    },
    {
      "id": 3, "status": "待确认", "pending": true, "abnormal": false,
      "文件路径": "/src/views/ArchiveList.tsx", "函数名": "ArchiveTable", "引用链": "router -> ArchiveList -> ArchiveTable",
      "登记编号": "DEAD-0003", "负责人": "赵六", "生效版本": "2.4.0-beta1", "附注": "归档列表无人使用需确认"
    },
    {
      "id": 4, "status": "草稿", "pending": true, "abnormal": false,
      "文件路径": "/src/composables/useOldEventBus.ts", "函数名": "emitBusEvent", "引用链": "多个组件引用链过长",
      "登记编号": "DEAD-0004", "负责人": "张三", "生效版本": "2.1.0", "附注": "旧版事件总线待清理"
    },
    {
      "id": 5, "status": "已确认", "pending": false, "abnormal": false,
      "文件路径": "/src/types/v1-migration.d.ts", "函数名": "MigrateV1ToV2", "引用链": "无引用（迁移完成后）",
      "登记编号": "DEAD-0005", "负责人": "王五", "生效版本": "2.2.0", "附注": "V1迁移类型定义已无用"
    }
  ],
  "cycled": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "起始模块": "/src/stores/cart.ts", "循环路径": "cart.ts -> useAuth.ts -> userStore.ts -> cart.ts", "依赖长度": 3,
      "登记编号": "CYCL-0001", "负责人": "李四", "生效版本": "2.4.0-beta1", "附注": "Cart-Auth-UserStore三角循环"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": false,
      "起始模块": "/src/utils/request.ts", "循环路径": "request.ts -> interceptor.ts -> token.ts -> request.ts", "依赖长度": 3,
      "登记编号": "CYCL-0002", "负责人": "王五", "生效版本": "2.2.0", "附注": "请求-拦截-令牌环路"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "起始模块": "/src/views/Dashboard.vue", "循环路径": "Dashboard -> DataTable -> exportHelper -> Dashboard", "依赖长度": 3,
      "登记编号": "CYCL-0003", "负责人": "张三", "生效版本": "2.3.0", "附注": "仪表盘-表格-导出工具环路"
    },
    {
      "id": 4, "status": "草稿", "pending": true, "abnormal": false,
      "起始模块": "/src/composables/useAuth.ts", "循环路径": "useAuth -> permissionGuard -> routeGuard -> useAuth", "依赖长度": 3,
      "登记编号": "CYCL-0004", "负责人": "张三", "生效版本": "2.1.0", "附注": "认证-权限-路由守卫循环"
    },
    {
      "id": 5, "status": "已撤回", "pending": false, "abnormal": true,
      "起始模块": "/src/utils/math.ts", "循环路径": "math -> stats -> analyzer -> math", "依赖长度": 12,
      "登记编号": "CYCL-0005", "负责人": "赵六", "生效版本": "2.5.0-alpha", "附注": "环路长度12过大，怀疑误报撤回"
    }
  ],
  "extract": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "样式文件": "/src/styles/global.scss", "提取规则": "MiniCssExtractPlugin", "生成路径": "/dist/css/global.abc123.css",
      "登记编号": "EXTR-0001", "负责人": "张三", "生效版本": "2.3.0", "附注": "全局样式提取"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "样式文件": "/src/styles/theme.scss", "提取规则": "sass-loader", "生成路径": "/dist/css/theme.def456.css",
      "登记编号": "EXTR-0002", "负责人": "赵六", "生效版本": "2.3.0", "附注": "主题样式SASS编译提取"
    },
    {
      "id": 3, "status": "待确认", "pending": true, "abnormal": false,
      "样式文件": "/src/views/Dashboard.module.css", "提取规则": "css-loader", "生成路径": "/dist/css/dashboard-ghi789.css",
      "登记编号": "EXTR-0003", "负责人": "张三", "生效版本": "2.4.0-beta1", "附注": "Dashboard CSS模块提取"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "样式文件": "/src/components/DataTable.module.less", "提取规则": "less-loader", "生成路径": "/dist/css/dataTable-jkl012.css",
      "登记编号": "EXTR-0004", "负责人": "李四", "生效版本": "2.3.0", "附注": "DataTable Less样式提取"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "样式文件": "/src/styles/animations.styl", "提取规则": "postcss", "生成路径": "/dist/css/anims-mno345.css",
      "登记编号": "EXTR-0005", "负责人": "赵六", "生效版本": "2.5.0-alpha", "附注": "动画样式Stylus转CSS提取"
    }
  ],
  "hashes": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "原始路径": "/src/views/Dashboard.vue", "哈希算法": "contenthash", "指纹字符": "a3f2c8b1e9d4",
      "登记编号": "HASH-0001", "负责人": "张三", "生效版本": "2.3.0", "附注": "Dashboard以contenthash命名"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "原始路径": "/src/components/DataTable.vue", "哈希算法": "chunkhash", "指纹字符": "7e1d4fa2c8b3",
      "登记编号": "HASH-0002", "负责人": "李四", "生效版本": "2.3.0", "附注": "DataTable使用chunkhash"
    },
    {
      "id": 3, "status": "待确认", "pending": true, "abnormal": false,
      "原始路径": "/src/utils/request.ts", "哈希算法": "contenthash", "指纹字符": "b8e3a2f1c7d0",
      "登记编号": "HASH-0003", "负责人": "王五", "生效版本": "2.2.0", "附注": "request模块contenthash待确认"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "原始路径": "/src/stores/cart.ts", "哈希算法": "hash", "指纹字符": "d4c1a7f3e2b0",
      "登记编号": "HASH-0004", "负责人": "李四", "生效版本": "2.4.0-beta1", "附注": "cart以完整hash命名"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "原始路径": "/src/styles/global.scss", "哈希算法": "md5", "指纹字符": "e9f0d1c2a3b45678",
      "登记编号": "HASH-0005", "负责人": "赵六", "生效版本": "2.5.0-alpha", "附注": "全局CSS使用MD5（非安全场景）"
    }
  ],
  "runtime": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "块标识": "webpack-runtime", "包含清单": "/src/utils/request.ts,/src/composables/useAuth.ts,/src/stores/cart.ts",
      "更新标记": "稳定",
      "登记编号": "RUNT-0001", "负责人": "张三", "生效版本": "2.3.0", "附注": "核心运行时块，包含请求认证存储"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "块标识": "manifest", "包含清单": "vue,axios,lodash-es,echarts",
      "更新标记": "偶尔更新",
      "登记编号": "RUNT-0002", "负责人": "王五", "生效版本": "2.2.0", "附注": "清单块，vendor升级时会变动"
    },
    {
      "id": 3, "status": "待确认", "pending": true, "abnormal": false,
      "块标识": "chunk-vendors", "包含清单": "pinia,echarts,/src/utils/request.ts",
      "更新标记": "频繁更新",
      "登记编号": "RUNT-0003", "负责人": "李四", "生效版本": "2.4.0-beta1", "附注": "供应商块频繁更新需关注"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "块标识": "chunk-common", "包含清单": "/src/components/DataTable.vue,/src/utils/format.ts,/src/utils/legacy/oldParser.ts",
      "更新标记": "稳定",
      "登记编号": "RUNT-0004", "负责人": "赵六", "生效版本": "2.3.0", "附注": "公共块包含DataTable和工具库"
    },
    {
      "id": 5, "status": "已撤回", "pending": false, "abnormal": true,
      "块标识": "chunk-expired", "包含清单": "/src/types/v1-migration.d.ts,/src/composables/useOldEventBus.ts",
      "更新标记": "冻结",
      "登记编号": "RUNT-0005", "负责人": "王五", "生效版本": "2.2.0", "附注": "已冻结的块，关联死码已撤回"
    }
  ],
  "async_chunk": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "分块名称": "settings-chunk", "触发路由": "/settings", "预加载标记": "preload",
      "登记编号": "ASYN-0001", "负责人": "王五", "生效版本": "2.2.0", "附注": "设置页preload预加载"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "分块名称": "dashboard-heavy", "触发路由": "/dashboard", "预加载标记": "prefetch",
      "登记编号": "ASYN-0002", "负责人": "张三", "生效版本": "2.3.0", "附注": "Dashboard预抓取"
    },
    {
      "id": 3, "status": "待确认", "pending": true, "abnormal": false,
      "分块名称": "cart-chunk", "触发路由": "/cart", "预加载标记": "preconnect",
      "登记编号": "ASYN-0003", "负责人": "李四", "生效版本": "2.4.0-beta1", "附注": "模块入口预连接优化"
    },
    {
      "id": 4, "status": "草稿", "pending": true, "abnormal": false,
      "分块名称": "report-chunk", "触发路由": "/reports/chunk-analysis", "预加载标记": "无",
      "登记编号": "ASYN-0004", "负责人": "赵六", "生效版本": "2.5.0-alpha", "附注": "报告页无预加载策略"
    },
    {
      "id": 5, "status": "已确认", "pending": false, "abnormal": false,
      "分块名称": "login-light", "触发路由": "/login", "预加载标记": "dns-prefetch",
      "登记编号": "ASYN-0005", "负责人": "张三", "生效版本": "2.3.0", "附注": "登录页DNS预解析"
    }
  ],
  "sourcemap": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "源映射文件": "/dist/js/Dashboard.abc123.js.map", "映射类型": "external", "覆盖模块": "/src/views/Dashboard.vue,/src/components/DataTable.vue",
      "登记编号": "SOUR-0001", "负责人": "张三", "生效版本": "2.3.0", "附注": "Dashboard及DataTable外部映射"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "源映射文件": "/dist/styles.css.map", "映射类型": "external", "覆盖模块": "/src/styles/global.scss,/src/styles/theme.scss",
      "登记编号": "SOUR-0002", "负责人": "赵六", "生效版本": "2.3.0", "附注": "CSS样式外部映射"
    },
    {
      "id": 3, "status": "待确认", "pending": true, "abnormal": false,
      "源映射文件": "/dist/js/cart.development.map", "映射类型": "eval-source-map", "覆盖模块": "/src/stores/cart.ts,/src/views/CartView.vue",
      "登记编号": "SOUR-0003", "负责人": "李四", "生效版本": "2.4.0-beta1", "附注": "开发环境eval映射"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "源映射文件": "/dist/js/vendor-production.map", "映射类型": "hidden-source-map", "覆盖模块": "vue,axios,lodash-es",
      "登记编号": "SOUR-0004", "负责人": "王五", "生效版本": "2.2.0", "附注": "生产环境隐藏映射"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "源映射文件": "/dist/legacy-app.js.map", "映射类型": "nosources-source-map", "覆盖模块": "/src/utils/legacy/oldParser.ts,/src/composables/useOldEventBus.ts",
      "登记编号": "SOUR-0005", "负责人": "赵六", "生效版本": "2.5.0-alpha", "附注": "遗留代码nosources模式"
    }
  ],
  "report2": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "报告标题": "V2.3.0拆包优化分析报告", "分析版本": "2.3.0", "改善建议": "建议将Dashboard的DataTable子组件按路由懒加载拆分，减少首屏加载200KB",
      "登记编号": "REPO-0001", "负责人": "张三", "生效版本": "2.3.0", "附注": "首屏体积优化报告"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "报告标题": "供应商库CDN化效果评估", "分析版本": "2.3.0", "改善建议": "将echarts和lodash-es完全CDN化后，vendor体积减少450KB",
      "登记编号": "REPO-0002", "负责人": "王五", "生效版本": "2.3.0", "附注": "CDN外链收益评估"
    },
    {
      "id": 3, "status": "待确认", "pending": true, "abnormal": false,
      "报告标题": "V2.4.0模块入口模块体积预警", "分析版本": "2.4.0-beta1", "改善建议": "模块入口模块从800K降至250K需要拆分cart store和cart UI组件",
      "登记编号": "REPO-0003", "负责人": "李四", "生效版本": "2.4.0-beta1", "附注": "模块入口体积超限预警"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "报告标题": "死码清理季度报告", "分析版本": "2.3.0", "改善建议": "已确认5处死码，合计释放128KB无用代码",
      "登记编号": "REPO-0004", "负责人": "赵六", "生效版本": "2.3.0", "附注": "死码清理成果报告"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "报告标题": "V2.5.0压缩算法对比实验", "分析版本": "2.5.0-alpha", "改善建议": "brotli对比gzip可节省额外12%体积",
      "登记编号": "REPO-0005", "负责人": "赵六", "生效版本": "2.5.0-alpha", "附注": "压缩算法实验初期报告"
    }
  ],
  "compare2": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "基准版本": "2.2.0", "对比版本": "2.3.0", "体积差异": "-156KB",
      "登记编号": "COMP-0001", "负责人": "张三", "生效版本": "2.3.0", "附注": "2.2->2.3总体积减少156K"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "基准版本": "2.2.0", "对比版本": "2.3.0", "体积差异": "42KB",
      "登记编号": "COMP-0002", "负责人": "王五", "生效版本": "2.3.0", "附注": "2.3新增功能导致vendor微增"
    },
    {
      "id": 3, "status": "待确认", "pending": true, "abnormal": false,
      "基准版本": "2.3.0", "对比版本": "2.4.0-beta1", "体积差异": "1.8MB",
      "登记编号": "COMP-0003", "负责人": "李四", "生效版本": "2.4.0-beta1", "附注": "模块入口模块大幅增加体积"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "基准版本": "2.3.0", "对比版本": "2.5.0-alpha", "体积差异": "-320KB",
      "登记编号": "COMP-0004", "负责人": "赵六", "生效版本": "2.5.0-alpha", "附注": "2.5清理后体积回落"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "基准版本": "2.1.0", "对比版本": "2.4.0-beta1", "体积差异": "2.3MB",
      "登记编号": "COMP-0005", "负责人": "张三", "生效版本": "2.4.0-beta1", "附注": "跨大版本对比，增量过大"
    }
  ],
  "brotli": [
    {
      "id": 1, "status": "已确认", "pending": false, "abnormal": false,
      "算法名称": "brotli", "原体积": "512KB", "压缩体积": "120KB",
      "登记编号": "BROT-0001", "负责人": "赵六", "生效版本": "2.3.0", "附注": "brotli压缩率76%领先"
    },
    {
      "id": 2, "status": "已确认", "pending": false, "abnormal": false,
      "算法名称": "gzip", "原体积": "512KB", "压缩体积": "156KB",
      "登记编号": "BROT-0002", "负责人": "赵六", "生效版本": "2.3.0", "附注": "gzip压缩率69%参考基准"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "算法名称": "zstd", "原体积": "512KB", "压缩体积": "115KB",
      "登记编号": "BROT-0003", "负责人": "赵六", "生效版本": "2.3.0", "附注": "zstd压缩率77%最佳"
    },
    {
      "id": 4, "status": "待确认", "pending": true, "abnormal": false,
      "算法名称": "deflate", "原体积": "768KB", "压缩体积": "280KB",
      "登记编号": "BROT-0004", "负责人": "王五", "生效版本": "2.3.0", "附注": "deflate压缩率偏低"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "算法名称": "zopfli", "原体积": "256KB", "压缩体积": "42KB",
      "登记编号": "BROT-0005", "负责人": "赵六", "生效版本": "2.5.0-alpha", "附注": "zopfli小体积极致压缩实验"
    }
  ],
}