<script setup>
import { computed, onMounted, ref, provide } from 'vue'
import {
  Search,
  Menu,
  X,
  Check,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Terminal,
  ExternalLink,
  FileText,
  Layers,
  List,
  BookMarked
} from '@lucide/vue'
import Mascot from './Mascot.vue'
import Home from './Home.vue'
import Commands from './Commands.vue'
import Gallery from './Gallery.vue'
import SearchDialog from './SearchDialog.vue'

const props = defineProps({
  page: Object,
  menu: Array,
  repo: String,
  base: String,
  version: String,
  commands: Array,
  commandCount: Number,
  gallery: Array
})
const { page, base } = props
const links = [
  ['guide/start/', '使用指南', 'guide'],
  ['commands/', '指令速查', 'commands'],
  ['gallery/', '功能图鉴', 'gallery'],
  ['dlc/install/', 'DLC 开发', 'dlc']
]
const article = !!page.html
const position = props.menu.findIndex((item) => item.path === page.path)
const neighbours = [props.menu[position - 1], props.menu[position + 1]]
const drawer = ref(false)
const finder = ref()
const toast = ref('')
const heading = ref('')
const top = ref(false)
const title = page.path.split('/')[0]
const section = title === 'reference' ? 'guide' : title
const side = props.menu.filter((p) => p.path.startsWith('dlc/') === (section === 'dlc'))
const headings = computed(() => page.headings?.filter((item) => item.level <= 3) || [])
let timeout
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    toast.value = '已复制到剪贴板'
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    toast.value = ok ? '已复制到剪贴板' : '请选中文字后手动复制'
    return ok
  } finally {
    clearTimeout(timeout)
    timeout = setTimeout(() => {
      toast.value = ''
    }, 1800)
  }
}
provide('book', { ...props, copy })
function openSearch() {
  drawer.value = false
  finder.value.open()
}
function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
async function articleClick(event) {
  if (event.target.closest('.copy-code')) {
    const button = event.target.closest('.copy-code')
    const text = button.closest('.code-box').querySelector('code').textContent.trimEnd()
    if (await copy(text)) {
      button.textContent = '已复制'
      setTimeout(() => {
        button.textContent = '复制'
      }, 1500)
    }
  }
}
onMounted(() => {
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      openSearch()
    }
    if (e.key === 'Escape') drawer.value = false
  })
  const targets = headings.value.map((h) => document.getElementById(h.id)).filter(Boolean)
  function update() {
    top.value = window.scrollY > 500
    if (targets.length)
      heading.value =
        [...targets].reverse().find((el) => el.getBoundingClientRect().top <= 125)?.id || targets[0].id
  }
  update()
  window.addEventListener('scroll', update, { passive: true })
  const active = document.querySelector('.side-nav [aria-current]')
  if (active) active.parentNode.scrollTop = Math.max(0, active.offsetTop - 300)
})
</script>

<template>
  <a class="skip" href="#main">跳到正文</a>
  <header class="doc-header">
    <div class="doc-head between" :class="{ wide: article }">
      <a class="brand" :href="base">
        <Mascot face />
        Steam Plugin
      </a>
      <nav class="top-links" aria-label="主导航">
        <a
          v-for="[url, text, group] in links"
          :key="url"
          :aria-current="section === group ? 'page' : undefined"
          :href="base + url"
        >
          {{ text }}
        </a>
      </nav>
      <div class="row">
        <button class="finder-btn" aria-label="搜索手册" @click="openSearch">
          <Search />
          <span>搜索手册</span>
          <kbd>Ctrl K</kbd>
        </button>
        <a
          class="repo-link"
          target="_blank"
          rel="noopener noreferrer"
          :href="repo"
          title="在 GitHub 上查看源代码"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M12 .8a11.5 11.5 0 0 0-3.64 22.41c.58.11.78-.25.78-.56v-2.2c-3.2.7-3.88-1.38-3.88-1.38-.52-1.33-1.27-1.68-1.27-1.68-1.04-.71.08-.7.08-.7 1.16.08 1.76 1.2 1.76 1.2 1.03 1.76 2.69 1.25 3.35.96.1-.74.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.69 0-1.25.45-2.28 1.18-3.09-.12-.3-.51-1.47.11-3.06 0 0 .97-.31 3.17 1.18a11.1 11.1 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.06.74.81 1.19 1.84 1.19 3.09 0 4.42-2.7 5.4-5.27 5.69.41.36.78 1.06.78 2.14v3.21c0 .31.21.67.79.56A11.5 11.5 0 0 0 12 .8Z"
            />
          </svg>
          <span>GitHub</span>
        </a>
        <button
          class="icon-btn mobile-nav"
          :aria-expanded="drawer"
          aria-label="导航菜单"
          @click="drawer = !drawer"
        >
          <X v-if="drawer" />
          <Menu v-else />
        </button>
      </div>
    </div>
  </header>
  <div v-if="drawer" class="nav-cover" @click="drawer = false"></div>
  <div class="doc-layout" :class="{ reading: article }">
    <aside class="side-nav" :class="{ show: drawer }" aria-label="章节导航">
      <div class="mobile-links">
        <a
          v-for="[url, text, group] in links"
          :key="url"
          :aria-current="section === group ? 'page' : undefined"
          :href="base + url"
        >
          {{ text }}
        </a>
      </div>
      <template v-if="article">
        <template v-for="(item, i) in side" :key="item.path">
          <b v-if="!i || side[i - 1].group !== item.group" class="row">
            <component
              :is="
                section === 'dlc' ? Layers : !i ? BookOpen : item.group === '功能指南' ? Terminal : FileText
              "
            />
            {{ item.group }}
          </b>
          <a :href="base + item.path + '/'" :aria-current="item.path === page.path ? 'page' : undefined">
            {{ item.title }}
          </a>
        </template>
        <a class="side-lower" :href="base + (section === 'dlc' ? 'guide/start/' : 'dlc/install/')">
          <BookMarked />
          {{ section === 'dlc' ? '使用指南' : 'DLC 开发' }}
          <ArrowRight />
        </a>
      </template>
    </aside>
    <main id="main" :class="{ article }">
      <Home v-if="!page.path" />
      <Commands v-else-if="page.path === 'commands'" />
      <Gallery v-else-if="page.path === 'gallery'" />
      <template v-else-if="article">
        <div class="crumb row">
          <a :href="base">手册</a>
          <ChevronRight />
          {{ page.group }}
        </div>
        <h1>{{ page.title }}</h1>
        <p class="lead">{{ page.description }}</p>
        <details v-if="headings.length" class="mini-outline">
          <summary>
            <List />
            本页目录
          </summary>
          <a
            v-for="h in headings"
            :key="h.id"
            :href="'#' + h.id"
            @click="$event.currentTarget.parentNode.open = false"
          >
            {{ h.title }}
          </a>
        </details>
        <article id="article" class="prose" v-html="page.html" @click="articleClick"></article>
        <div class="edit-line between wrap">
          <span>Steam Plugin · v{{ version }}</span>
          <a :href="repo + '/issues'" target="_blank" rel="noopener" class="row">
            反馈问题
            <ExternalLink />
          </a>
        </div>
        <nav class="neighbours">
          <template v-for="(item, i) in neighbours" :key="i">
            <a v-if="item" :href="base + item.path + '/'" class="surface">
              <small>{{ i ? '下一篇' : '上一篇' }}</small>
              <b class="row">
                <ArrowLeft v-if="!i" />
                {{ item.title }}
                <ArrowRight v-if="i" />
              </b>
            </a>
            <span v-else></span>
          </template>
        </nav>
      </template>
      <section v-else class="not-found">
        <Mascot />
        <h1>{{ page.title }}</h1>
        <p class="sub">{{ page.description }}</p>
        <div class="row">
          <a class="btn primary" :href="base">返回首页</a>
          <button class="btn" @click="openSearch">搜索手册</button>
        </div>
      </section>
    </main>
    <aside v-if="article" class="outline">
      <b class="row">
        <List />
        本页目录
      </b>
      <a
        v-for="h in headings"
        :key="h.id"
        :class="{ child: h.level === 3 }"
        :aria-current="heading === h.id ? 'location' : undefined"
        :href="'#' + h.id"
      >
        {{ h.title }}
      </a>
    </aside>
  </div>
  <footer v-if="!article" class="doc-footer between wrap">
    <span>Steam Plugin · v{{ version }} · MIT License</span>
    <div class="row">
      <a :href="base + 'reference/changelog/'">更新记录</a>
      <a :href="base + 'guide/faq/'">常见问题</a>
      <a :href="repo + '/issues'" target="_blank" rel="noopener">反馈问题</a>
    </div>
  </footer>
  <button v-if="top" class="btn back-top" aria-label="回到顶部" @click="scrollTop"><ArrowUp /></button>
  <SearchDialog ref="finder" />
  <div v-if="toast" class="toast" role="status">
    <Check />
    {{ toast }}
  </div>
</template>
