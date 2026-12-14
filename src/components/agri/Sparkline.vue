<template>
  <svg :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none" role="img">
    <path :d="areaPath" :fill="color" opacity=".12" />
    <path :d="linePath" fill="none" :stroke="color" stroke-width="1.6" stroke-linecap="round" />
    <circle :cx="last[0]" :cy="last[1]" r="2.2" :fill="color" />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{ values: number[]; color?: string; width?: number; height?: number }>(),
  { color: '#88b893', width: 92, height: 30 }
)

const W = computed(() => props.width)
const H = computed(() => props.height)

const points = computed(() => {
  const vals = props.values.length ? props.values : [0, 0]
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const span = max - min || 1
  const n = vals.length
  return vals.map((v, i) => [
    +(4 + (i * (W.value - 8)) / Math.max(1, n - 1)).toFixed(1),
    +(H.value - 5 - ((v - min) / span) * (H.value - 12)).toFixed(1),
  ])
})

const linePath = computed(() =>
  points.value.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ')
)

const areaPath = computed(
  () => `${linePath.value} L${W.value - 4} ${H.value - 2} L4 ${H.value - 2} Z`
)

const last = computed(() => points.value[points.value.length - 1] ?? [0, 0])
</script>
