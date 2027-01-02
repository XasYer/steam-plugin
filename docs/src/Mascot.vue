<script setup>
defineProps({ face: Boolean, desk: Boolean })
</script>

<template>
  <svg
    class="mascot"
    xmlns="http://www.w3.org/2000/svg"
    :viewBox="face ? '69 -4 187 125' : '9 -7 317 153'"
    fill="none"
    aria-hidden="true"
  >
    <!-- 与插件帮助页共用的耳机猫，控制台使用笔记本造型。 -->
    <g stroke="#302837" :stroke-width="face ? 5.2 : 3.3" stroke-linecap="round" stroke-linejoin="round">
      <path v-if="!face" fill="#fff8db" d="M110 139l6-43C75 26 118-1 167 9c45 0 68 16 60 88l18 42Z" />
      <path fill="#ea633a" d="M94 74c-2-83 142-99 142 5l-11 2c0-91-121-75-120-5Z" />
      <path
        fill="#fffef1"
        d="M100 68 107 20Q108 6 119 11l27 18Q161 25 178 29l23-19Q209 2 213 15l11 50c23 48-30 48-55 48-49 1-83-6-69-45Z"
      />
      <path d="M114 43l3-22 16 12Zm78-11 14-13 5 24Z" fill="#ff9b89" stroke="none" />
      <path d="M152 31l4 10 7-11m6-1 4 9 5-8" stroke="#efa364" stroke-width="4" />
      <path fill="#fc6b3b" d="M105 53c-32-3-35 51-5 49l8-3V56Zm116 2c33-5 34 42 7 46h-9V57Z" />
      <rect x="97" y="50" width="15" height="55" rx="7.5" fill="#514461" />
      <rect x="213" y="50" width="15" height="55" rx="7.5" fill="#514461" />
      <path stroke="#ffcf6e" stroke-width="4" fill="none" d="M87 67q-5 6-3 15m152-16q4 5 4 13" />
      <g fill="#302636" stroke="none">
        <ellipse cx="137" cy="66" rx="6.8" ry="10" />
        <ellipse cx="186" cy="66" rx="6.8" ry="10" />
      </g>
      <g fill="#fff" stroke="none">
        <circle cx="135" cy="62" r="2.3" />
        <circle cx="184" cy="62" r="2.3" />
      </g>
      <path fill="#ff8166" d="M154 79q10 7 16 0c-2 19-13 19-16 0Z" />
      <path d="M147 76q9 9 15-3 7 12 15 2M159 70h6l-3 3Z" fill="#fffbe8" />
      <path fill="none" stroke-width="2.4" d="M122 79l-15-3m15 9-16 4m94-10 18-5m-18 11 16 5" />
      <g fill="#ff937c" opacity=".76" stroke="none">
        <ellipse cx="130" cy="80" rx="8.5" ry="4" />
        <ellipse cx="193" cy="80" rx="8.5" ry="4" />
      </g>
      <template v-if="!face">
        <g v-if="desk">
          <path d="M83 139h165" />
          <path d="M103 137l-8-41q-1-6 6-6h122q7 0 6 6l-8 41z" fill="#a499ee" />
          <rect x="91" y="132" width="143" height="8" rx="4" fill="#e2dcff" />
          <g stroke="none" fill="#fff">
            <path d="M153 119q-2-3 3-7 7-9 14 3 5 8-9 6-5 2-8-2Z" />
            <circle cx="151" cy="109" r="2.5" />
            <circle cx="158" cy="104" r="3" />
            <circle cx="166" cy="104" r="3" />
            <circle cx="173" cy="109" r="2.5" />
          </g>
        </g>
        <g v-else>
          <path fill="#7268ca" d="M117 137q3-41 18-41l13 3 26-1 12-3q16-1 21 43h-17l-13-12h-30l-12 12Z" />
          <path d="M132 111h14m-7-7v14" stroke-width="6" />
          <circle cx="181" cy="113" r="4.5" fill="#ffd64d" />
          <circle cx="191" cy="104" r="4.5" fill="#fd8d75" />
          <path fill="#fffeed" d="M102 133q-4-28 16-27c9-2 16 17 8 28Zm88 1q4-27 20-25c13 6 12 14 11 25Z" />
          <path d="M115 111l4 6m-10-2 3 6m94-7-2 6m9-2-2 5" stroke-width="1.9" />
          <path d="M81 139h166" />
        </g>
        <path d="M32 31l12-12 12 18 9-6 7 28-20-11-8 6Z" fill="#ff694b" />
        <path d="M61 67l5 12 12 2-10 9 1 13-12-7-10 5 3-14-8-9 13 1Z" fill="#fff8d4" />
        <path d="M258 45c-18-29 14-37 16-19 14-23 35 1 8 20l-14 10Z" fill="#fa625a" />
        <path d="M273 71l5 12 13 3-11 6-3 13-6-12-12-3 11-6Z" fill="#fff8c9" />
        <path
          fill="none"
          stroke-width="3.5"
          d="M20 66l10 2m-9 12 11-5M247 33l-6-13m-8 21-5-6m67 29 14-12m-10 23 14-4"
        />
      </template>
    </g>
  </svg>
</template>
