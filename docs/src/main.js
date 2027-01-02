import { createSSRApp } from 'vue'
import App from './App.vue'
import './base.css'
import './docs.css'

const props = JSON.parse(document.getElementById('initial').textContent)
const article = document.getElementById('article')
if (article) props.page.html = article.innerHTML
createSSRApp(App, props).mount('#app')
