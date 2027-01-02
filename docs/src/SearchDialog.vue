<script setup>
import { computed, inject, nextTick, ref, watch } from 'vue'
import { Search, FileText, Terminal, CornerDownLeft, X } from '@lucide/vue'
const { base, menu } = inject('book')
const dialog = ref()
const input = ref()
const items = ref([])
const failed = ref(false)
const q = ref('')
const cursor = ref(0)
const hot = ['guide/start', 'guide/setup', 'guide/binding', 'guide/push', 'guide/admin', 'dlc/quickstart']
const results = computed(() => {
  const terms = q.value.toLowerCase().trim().split(/\s+/)
  if (!terms[0])
    return hot.map((path) => {
      const item = menu.find((p) => p.path === path)
      return { label: item.title, title: item.group, url: path + '/' }
    })
  const hits = []
  for (const item of items.value) {
    const label = item.label.toLowerCase()
    const text = [label, item.title, item.group, item.text].join(' ').toLowerCase()
    if (!terms.every((term) => text.includes(term))) continue
    const rank = terms.reduce(
      (score, t) =>
        score +
        (label === t
          ? 20
          : label.startsWith(t)
            ? 10
            : label.includes(t)
              ? 6
              : item.title.toLowerCase().includes(t)
                ? 2
                : 1),
      0
    )
    hits.push({ ...item, rank })
  }
  return hits.sort((a, b) => b.rank - a.rank).slice(0, 18)
})
watch(q, () => {
  cursor.value = 0
})
async function open() {
  q.value = ''
  cursor.value = 0
  dialog.value.showModal()
  input.value.focus()
  if (!items.value.length) {
    failed.value = false
    try {
      const res = await fetch(base + 'search.json')
      if (!res.ok) throw Error()
      items.value = await res.json()
    } catch {
      failed.value = true
    }
  }
}
async function move(n) {
  const size = results.value.length
  if (!size) return
  cursor.value = (cursor.value + n + size) % size
  await nextTick()
  dialog.value.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
}
function choose() {
  const result = results.value[cursor.value]
  if (result) {
    dialog.value.close()
    location.href = base + result.url
  }
}
defineExpose({ open })
</script>
<template>
  <dialog
    ref="dialog"
    class="dialog find"
    aria-label="站内搜索"
    @click.self="dialog.close()"
    @keydown.down.prevent="move(1)"
    @keydown.up.prevent="move(-1)"
    @keydown.enter.prevent="choose"
  >
    <div>
      <header class="row">
        <Search />
        <input
          ref="input"
          v-model="q"
          type="search"
          placeholder="搜索指令、设置或开发文档"
          aria-label="输入关键词"
          autocomplete="off"
        />
        <button class="icon-btn" aria-label="关闭搜索" @click="dialog.close()"><X /></button>
      </header>
      <div class="hits" role="listbox" aria-label="搜索结果">
        <small>{{ q ? '搜索结果' : '常用章节' }}</small>
        <a
          v-for="(result, i) in results"
          :key="result.url"
          :href="base + result.url"
          role="option"
          :aria-selected="cursor === i"
          @mousemove="cursor = i"
          @click="dialog.close()"
        >
          <Terminal v-if="result.group === '指令'" />
          <FileText v-else />
          <span>
            <b>{{ result.label }}</b>
            <small>{{ result.title }} {{ result.group === '指令' ? ' · ' + result.text : '' }}</small>
          </span>
          <CornerDownLeft />
        </a>
        <p v-if="!results.length" class="sub">
          {{
            failed
              ? '索引读取失败，请检查网络后重新打开。'
              : items.length
                ? '没有相关结果，试试「绑定」「推送」或「DLC」。'
                : '正在加载索引…'
          }}
        </p>
      </div>
      <footer class="row">
        <kbd>↑</kbd>
        <kbd>↓</kbd>
        选择
        <kbd>Enter</kbd>
        访问
        <kbd>Esc</kbd>
        关闭
      </footer>
    </div>
  </dialog>
</template>
