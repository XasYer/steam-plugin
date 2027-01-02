<script setup>
import { computed, inject, onMounted, ref } from 'vue'
import { Expand, Copy, X, Images, ChevronLeft, ChevronRight, Check } from '@lucide/vue'
const { page, base, gallery, copy } = inject('book')
const categories = ['全部', ...new Set(gallery.map((p) => p.category))]
const filter = ref('全部')
const items = computed(() => gallery.filter((p) => filter.value === '全部' || p.category === filter.value))
const current = ref()
const modal = ref()
const copied = ref(false)
async function copyCurrent() {
  copied.value = await copy(current.value.text)
}
function open(item) {
  current.value = item
  copied.value = false
  if (!modal.value.open) modal.value.showModal()
  modal.value.scrollTop = 0
}
function move(n) {
  const i = items.value.findIndex((item) => item.id === current.value.id)
  open(items.value[(i + n + items.value.length) % items.value.length])
}
onMounted(() => {
  const params = new URLSearchParams(location.search)
  if (categories.includes(params.get('category'))) filter.value = params.get('category')
  const item = items.value.find((p) => p.id === params.get('id'))
  if (item) open(item)
})
</script>
<template>
  <section class="catalog gallery">
    <div class="page-lead">
      <span class="tag orange">
        <Images />
        {{ gallery.length }} 组预览
      </span>
      <h1>{{ page.title }}</h1>
      <p>{{ page.description }}</p>
    </div>
    <div class="pills">
      <button
        v-for="label in categories"
        :key="label"
        :aria-pressed="label === filter"
        @click="filter = label"
      >
        {{ label }}
      </button>
    </div>
    <div class="gallery-grid">
      <section v-for="p in items" :key="p.id" class="sample surface">
        <button class="preview" @click="open(p)">
          <img :src="base + 'examples/' + p.id + '-thumb.jpg'" loading="lazy" :alt="p.title + '预览'" />
          <span><Expand /></span>
        </button>
        <div class="sample-text">
          <h2>{{ p.title }}</h2>
          <p>{{ p.desc }}</p>
          <button class="between" @click="copy(p.text)">
            <code>{{ p.text }}</code>
            <Copy />
          </button>
        </div>
      </section>
    </div>
    <dialog
      class="dialog gallery-modal"
      ref="modal"
      @click.self="modal.close()"
      @keydown.left.prevent="move(-1)"
      @keydown.right.prevent="move(1)"
    >
      <template v-if="current">
        <header class="between">
          <b>{{ current.title }}</b>
          <div class="row">
            <button class="btn sm" @click="copyCurrent()">
              <Check v-if="copied" />
              <Copy v-else />
              {{ copied ? '已复制' : '复制指令' }}
            </button>
            <button class="icon-btn" aria-label="上一张" @click="move(-1)"><ChevronLeft /></button>
            <button class="icon-btn" aria-label="下一张" @click="move(1)"><ChevronRight /></button>
            <button class="icon-btn" aria-label="关闭大图" @click="modal.close()"><X /></button>
          </div>
        </header>
        <img
          :key="current.id"
          :src="base + 'examples/' + current.id + '.jpg'"
          :alt="current.title + '完整效果'"
        />
      </template>
    </dialog>
  </section>
</template>
