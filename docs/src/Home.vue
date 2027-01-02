<script setup>
import { inject } from 'vue'
import {
  ArrowRight,
  BookOpen,
  Terminal,
  ChevronRight,
  Copy,
  Bell,
  Puzzle,
  MonitorCog,
  Gamepad2,
  Sparkles,
  ArrowUpRight
} from '@lucide/vue'
import Mascot from './Mascot.vue'
const { base, version, gallery, copy } = inject('book')
const shortcuts = [
  ['guide/binding/', '绑定账号', '好友码与多账号切换', Gamepad2, 'violet'],
  ['guide/push/', '订阅推送', '游玩动态与降价提醒', Bell, 'green'],
  ['guide/admin/', '网页后台', '管理用户、设置与任务', MonitorCog, 'orange'],
  ['dlc/quickstart/', '开发 DLC', '扩展指令、服务与主题', Puzzle, 'yellow']
]
</script>
<template>
  <div class="landing">
    <section class="hero">
      <div class="hero-info">
        <a class="release" :href="base + 'reference/changelog/'">
          <span></span>
          v{{ version }}
          <i></i>
          更新记录
          <ChevronRight />
        </a>
        <h1>
          Steam
          <span>
            插件手册
            <svg viewBox="0 0 282 17" preserveAspectRatio="none" aria-hidden="true">
              <path fill="#ffcc56" d="M1 9 Q108 -5 264 4l16 6-18 4Q130 8 4 17Z" />
            </svg>
          </span>
        </h1>
        <p>把 Steam 带进你的群聊。查游戏、看群友动态、订阅降价提醒，或用 DLC 扩展自己的机器人。</p>
        <div class="row hero-actions">
          <a :href="base + 'guide/start/'" class="btn dark">
            <BookOpen />
            快速开始
            <ArrowRight />
          </a>
          <a :href="base + 'commands/'" class="btn">
            <Terminal />
            指令速查
          </a>
        </div>
        <div class="platforms">
          <span>适用于</span>
          Miao-Yunzai
          <i></i>
          TRSS-Yunzai
        </div>
      </div>
      <div class="hero-art">
        <div class="sun dotted"></div>
        <div class="orbit"></div>
        <span class="spark-a"><Sparkles /></span>
        <span class="spark-b">✦</span>
        <div class="game-tag row">
          <span></span>
          游戏中
          <Gamepad2 />
        </div>
        <Mascot />
        <button class="sample-command" title="复制帮助指令" @click="copy('#steam帮助')">
          <Terminal />
          <code>#steam帮助</code>
          <Copy />
        </button>
      </div>
    </section>
    <nav class="quick-links" aria-label="常用指南">
      <a v-for="[url, title, note, icon, color] in shortcuts" :key="url" :href="base + url" class="surface">
        <span class="tile-icon" :class="color"><component :is="icon" /></span>
        <div>
          <b>{{ title }}</b>
          <small>{{ note }}</small>
        </div>
        <ChevronRight />
      </a>
    </nav>
    <section class="samples">
      <header class="between">
        <h2>群聊里的 Steam</h2>
        <a :href="base + 'gallery/'" class="row">
          查看全部图鉴
          <ArrowRight />
        </a>
      </header>
      <div class="gallery-grid">
        <a
          v-for="card in gallery"
          :key="card.id"
          class="surface sample"
          :href="base + 'gallery/?id=' + card.id"
        >
          <div class="between">
            <div>
              <h3>{{ card.title }}</h3>
              <code>{{ card.text }}</code>
            </div>
            <ArrowUpRight />
          </div>
          <div class="preview">
            <img :src="base + 'examples/' + card.id + '-thumb.jpg'" :alt="card.title + '模拟图'" />
          </div>
        </a>
      </div>
    </section>
  </div>
</template>
