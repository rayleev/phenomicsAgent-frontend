import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './style.css'
import './views/agri/agri.css'
import 'ol/ol.css'

const app = createApp(App)
app.use(router)
app.mount('#app')
