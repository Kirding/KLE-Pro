import { createApp } from 'vue'
import { createPinia } from 'pinia'
import 'font-awesome/css/font-awesome.css'
import './style.css'
import App from './App.vue'

createApp(App).use(createPinia()).mount('#app')
