<template>
  <svg class="ag-chart" :viewBox="`0 0 ${W} ${H}`" role="img">
    <g>
      <line
        v-for="(tick, i) in yTicks"
        :key="`g${i}`"
        class="ag-chart-grid"
        :x1="L"
        :y1="tick.y"
        :x2="W - R"
        :y2="tick.y"
      />
      <text
        v-for="(tick, i) in yTicks"
        :key="`t${i}`"
        class="ag-chart-axis"
        :x="L - 7"
        :y="tick.y + 3"
        text-anchor="end"
      >
        {{ tick.label }}
      </text>
    </g>
    <g v-for="(bar, i) in bars" :key="`b${i}`">
      <rect
        :x="bar.x"
        :y="bar.y"
        :width="bar.w"
        :height="bar.h"
        rx="2"
        :fill="color"
        :opacity="bar.value > 0 ? 0.82 : 0.18"
      >
        <title>{{ bar.label }}：{{ bar.value }}</title>
      </rect>
      <text
        v-if="bar.showLabel"
        class="ag-chart-axis"
        :x="bar.x + bar.w / 2"
        :y="H - 8"
        text-anchor="middle"
      >
        {{ bar.label }}
      </text>
    </g>
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    labels: string[]
    data: number[]
    color?: string
    height?: number
  }>(),
  { color: '#88b893', height: 170 }
)

const W = 760
const L = 46
const R = 16
const T = 12
const B = 24

const H = computed(() => props.height)
const max = computed(() => Math.max(...props.data, 1))
const dec = computed(() => (max.value >= 20 ? 0 : 1))

const yTicks = computed(() =>
  [0, 1, 2, 3].map((i) => {
    const v = (max.value * i) / 3
    return {
      y: +(T + (H.value - T - B) - (v / max.value) * (H.value - T - B)).toFixed(1),
      label: v.toFixed(dec.value),
    }
  })
)

const bars = computed(() => {
  const iw = W - L - R
  const ih = H.value - T - B
  const n = Math.max(1, props.data.length)
  const bw = Math.max(2, (iw / n) * 0.62)
  const step = Math.max(1, Math.ceil(n / 9))
  return props.data.map((value, i) => {
    const x = L + ((i + 0.5) * iw) / n - bw / 2
    const h = Math.max(0, (value / max.value) * ih)
    return {
      x: +x.toFixed(1),
      y: +(T + ih - h).toFixed(1),
      w: +bw.toFixed(1),
      h: +h.toFixed(1),
      value,
      label: props.labels[i] ?? '',
      showLabel: i % step === 0 || i === n - 1,
    }
  })
})
</script>
