<template>
  <div class="app-shell">
    <aside class="app-side">
      <h1 class="app-title">资源拆包站</h1>
      <nav class="nav-list">
        <RouterLink v-for="item in navItems" :key="item.path" :to="item.path" class="nav-item">
          {{ item.label }}
        </RouterLink>
      </nav>
    </aside>
    <main class="app-main">
      <header class="app-head">
        <span class="head-desc">登记模块拆包记录，核对分片前后的加载体积与下载耗时变化。</span>
      </header>
      <RouterView :key="$route.path" />
    </main>
  </div>
</template>

<script setup lang="ts">
const navItems = [{ label: "运营概览", path: "/" }, { label: "模块登记", path: "/module" }, { label: "拆分策略", path: "/split" }, { label: "导入图谱", path: "/imports" }, { label: "公共抽离", path: "/shared" }, { label: "供应商库", path: "/vendor" }, { label: "入口清单", path: "/entry" }, { label: "交接核验", path: "/handover" }, { label: "动态导入", path: "/dynamic" }, { label: "体积统计", path: "/size" }, { label: "死码检测", path: "/dead" }, { label: "循环依赖", path: "/cycled" }, { label: "CSS抽离", path: "/extract" }, { label: "文件名哈希", path: "/hashes" }, { label: "运行时块", path: "/runtime" }, { label: "异步分块", path: "/async_chunk" }, { label: "源码映射", path: "/sourcemap" }, { label: "拆包报告", path: "/report2" }, { label: "版本对比", path: "/compare2" }, { label: "压缩实验", path: "/brotli" }]
</script>
