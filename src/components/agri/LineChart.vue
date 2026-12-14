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
    <text v-if="unit" class="ag-chart-tip" :x="L" :y="T - 2" text-anchor="start">{{ unit }}</text>
    <g>
      <template v-for="(label, i) in xLabels" :key="`x${i}`">
        <text class="ag-chart-axis" :x="label.x" :y="H - 8" text-anchor="middle">{{ label.text }}</text>
      </template>
    </g>
    <g v-for="(s, si) in series" :key="`s${si}`">
      <path v-if="s.area" :d="areaD(s.data)" :fill="s.color" opacity=".1" />
      <path
        :d="lineD(s.data)"
        fill="none"
        :stroke="s.color"
        :stroke-width="s.width || 2"
        :stroke-dasharray="s.dash ? '4 4' : undefined"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </g>
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'

export interface ChartSeries {
  name: string
  color: string
  data: number[]
  width?: number
  dash?: boolean
  area?: boolean
}

const props = withDefaults(
  defineProps<{
    labels: string[]
    series: ChartSeries[]
    height?: number
    yMin?: number
    yMax?: number
    unit?: string
    decimals?: number
  }>(),
  { height: 240, yMin: undefined, yMax: undefined, unit: '', decimals: undefined }
)

const W = 760
const L = 46
const R = 16
const T = 14
const B = 26

const H = computed(() => props.height)

const bounds = computed(() => {
  const all = props.series.flatMap((s) => s.data).filter((v) => Number.isFinite(v))
  let min = props.yMin ?? Math.min(...all)
  let max = props.yMax ?? Math.max(...all)
  if (props.yMin == null) min -= (max - min) * 0.12 || 1
  if (props.yMax == null) max += (max - min) * 0.12 || 1
  return { min, max }
})

const dec = computed(() => {
  if (props.decimals != null) return props.decimals
  const { min, max } = bounds.value
  return max - min >= 20 ? 0 : 1
})

const xAt = (i: number) => {
  const iw = W - L - R
  const n = props.labels.length
  return L + (n <= 1 ? iw / 2 : (i * iw) / (n - 1))
}

const yAt = (v: number) => {
  const { min, max } = bounds.value
  const ih = H.value - T - B
  return T + ih - ((v - min) / (max - min || 1)) * ih
}

const yTicks = computed(() => {
  const { min, max } = bounds.value
  return [0, 1, 2, 3, 4].map((i) => {
    const v = min + ((max - min) * i) / 4
    return { y: +yAt(v).toFixed(1), label: v.toFixed(dec.value) }
  })
})

const xLabels = computed(() => {
  const step = Math.max(1, Math.ceil(props.labels.length / 9))
  return props.labels
    .map((text, i) => ({ text, i }))
    .filter(({ i }) => i % step === 0 || i === props.labels.length - 1)
    .map(({ text, i }) => ({ text, x: +xAt(i).toFixed(1) }))
})

function lineD(data: number[]) {
  return data.map((v, i) => `${i ? 'L' : 'M'}${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`).join(' ')
}

function areaD(data: number[]) {
  const base = T + H.value - T - B
  return `${lineD(data)} L${xAt(data.length - 1).toFixed(1)} ${base} L${xAt(0).toFixed(1)} ${base} Z`
}
</script>
