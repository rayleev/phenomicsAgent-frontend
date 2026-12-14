<template>
  <div class="ag-donut-row">
    <div class="ag-donut" :style="{ background: gradient }">
      <div class="ag-donut-center">
        <b>{{ centerValue }}</b>
        <span>{{ centerLabel }}</span>
      </div>
    </div>
    <div class="ag-donut-legend">
      <div v-for="(item, i) in items" :key="item.name" class="row">
        <i :style="{ background: colors[i % colors.length] }"></i>
        <span>{{ item.name }}</span>
        <span class="pct">{{ item.pct.toFixed(1) }}%</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  items: Array<{ name: string; pct: number }>
  centerValue: string | number
  centerLabel: string
}>()

const colors = ['#6fa37a', '#b5d1b5', '#d4a373', '#c9bda3', '#8fa3b8', '#e2dac9']

const gradient = computed(() => {
  let acc = 0
  const stops = props.items.map((item, i) => {
    const start = acc
    acc += item.pct
    return `${colors[i % colors.length]} ${start.toFixed(1)}% ${acc.toFixed(1)}%`
  })
  return `conic-gradient(${stops.join(', ')})`
})
</script>
