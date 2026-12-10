import { createApp } from 'vue'

import App from './App.vue'
import router from './router'
import { installHandoverFacade } from './handover/facade'
import './styles/global.css'

const app = createApp(App)
app.use(router)
app.mount('#app')

// 挂载 window.__HANDOVER__ 程序化核验门面（页面与自动化脚本可直接驱动同一状态机）。
installHandoverFacade()
