<script setup>
import { inject, computed, ref, onMounted } from 'vue'
import { Copy, Search, ArrowUpRight, Terminal, X } from '@lucide/vue'
const { page, base, commands, copy } = inject('book')
const categories = ['全部', ...new Set(commands.map((c) => c.category))]
const q = ref('')
const category = ref('全部')
const role = ref('')
const list = computed(() => {
  const keys = q.value.toLowerCase().trim().split(/\s+/)
  return commands.filter(
    (c) =>
      (category.value === '全部' || c.category === category.value) &&
      (!role.value || (role.value === '普通' ? !c.role.includes('主人') : c.role.includes(role.value))) &&
      keys.every((key) => [c.text, c.desc, c.category, c.dlc].join(' ').toLowerCase().includes(key))
  )
})
function reset() {
  category.value = '全部'
  role.value = q.value = ''
}
onMounted(() => {
  const params = new URLSearchParams(location.search)
  q.value = params.get('q') || ''
  if (categories.includes(params.get('category'))) category.value = params.get('category')
})
</script>
<template>
  <section class="catalog">
    <div class="page-lead">
      <span class="tag violet">
        <Terminal />
        {{ commands.length }} 条示例
      </span>
      <h1>{{ page.title }}</h1>
      <p>{{ page.description }}</p>
    </div>
    <div class="command-filter">
      <div class="between wrap">
        <label class="filter-input">
          <Search />
          <input v-model="q" type="search" placeholder="试试「库存」「降价」「DLC」" aria-label="筛选指令" />
        </label>
        <select v-model="role" aria-label="使用范围">
          <option value="">全部使用范围</option>
          <option value="普通">非主人可用</option>
          <option value="主人">仅主人</option>
          <option value="群聊">群聊</option>
          <option value="私聊">私聊</option>
        </select>
      </div>
      <div class="pills">
        <button
          v-for="label in categories"
          :key="label"
          :aria-pressed="category === label"
          @click="category = label"
        >
          {{ label }}
        </button>
      </div>
    </div>
    <div class="between results-count">
      <span>找到 {{ list.length }} 条指令</span>
      <button v-if="q || role || category !== '全部'" class="row" @click="reset">
        <X />
        清空筛选
      </button>
    </div>
    <section class="command-list surface">
      <div v-for="c in list" :key="c.text" class="cmd-row">
        <a class="category" :href="base + c.path + '/'" :title="'查看' + c.category + '指南'">
          {{ c.category }}
          <ArrowUpRight />
        </a>
        <code>{{ c.text }}</code>
        <div class="cmd-desc">
          <span>{{ c.desc }}</span>
          <span v-if="c.role" class="tag yellow">{{ c.role }}</span>
          <span v-if="c.dlc" class="tag violet">{{ c.dlc }}</span>
        </div>
        <button class="icon-btn" :aria-label="'复制 ' + c.text" @click="copy(c.text)" title="复制指令">
          <Copy />
        </button>
      </div>
      <div v-if="!list.length" class="no-match">
        <p>没有匹配的指令</p>
        <button class="btn" @click="reset">显示全部</button>
      </div>
    </section>
  </section>
</template>
