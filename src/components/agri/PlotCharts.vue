<template>
  <div class="pc">
    <div class="pc-head">
      <div class="ag-tabs pc-tabs">
        <button
          v-for="m in modes"
          :key="m.key"
          class="ag-tab"
          :class="{ active: mode === m.key }"
          @click="mode = m.key"
        >
          {{ m.label }}
        </button>
      </div>
      <span class="ag-spacer"></span>
      <select v-if="mode !== 'trend'" v-model="traitKey" class="pc-select">
        <option v-for="t in traits" :key="t.key" :value="t.key">
          {{ t.name }}{{ t.unit ? `（${t.unit}）` : '' }}
        </option>
      </select>
      <span class="pc-note">{{ note }}</span>
    </div>

    <div v-if="!traits.length" class="pc-empty">该试验暂无性状数据</div>

    <div v-else-if="mode === 'trend'" class="pc-grid">
      <button
        v-for="t in traits"
        :key="t.key"
        class="pc-cell"
        :class="{ active: t.key === traitKey }"
        @click="traitKey = t.key"
      >
        <div class="pc-cell-head">
          <span class="pc-name">{{ t.name }}</span>
          <span class="pc-val">{{ valueText(t.key) }}</span>
        </div>
        <Sparkline
          :values="seriesOf(t.key)"
          :color="t.color"
          :marker-index="markerIndexOf(t.key)"
          class="pc-spark"
        />
        <div class="pc-axis">
          <span>{{ shortDate(dates[0]) }}</span>
          <span>{{ shortDate(dates[dates.length - 1]) }}</span>
        </div>
        <div class="pc-cell-foot">
          <span>{{ t.unit || '—' }}</span>
          <span>{{ t.note }}</span>
        </div>
      </button>
    </div>

    <template v-else-if="mode === 'bar'">
      <div class="pc-bar-body">
        <div class="pc-bar-axis">
          <span>{{ traitMax.toFixed(1) }}</span>
          <span>{{ barMidText }}</span>
          <span>{{ traitMin.toFixed(1) }}</span>
        </div>
        <div class="pc-bar-wrap">
          <div
            v-for="p in plots"
            :key="p.code"
            class="pc-bar-col"
            :class="{ active: p.code === selectedCode }"
            :title="`${p.code} · ${barValueText(p)}`"
          >
            <div class="pc-bar" :style="{ height: barHeight(p), background: barColor(p) }"></div>
          </div>
        </div>
      </div>
      <div class="pc-bar-x">
        <span>{{ plots[0]?.code }}</span>
        <span>{{ plots[Math.floor(plots.length / 2)]?.code }}</span>
        <span>{{ plots[plots.length - 1]?.code }}</span>
      </div>
      <div class="pc-legend">
        <span>{{ traitMin.toFixed(1) }}</span>
        <span class="pc-legend-bar" :style="{ background: heatGradient }"></span>
        <span>{{ traitMax.toFixed(1) }}</span>
        <span class="pc-legend-note">{{ traitMeta?.unit || '—' }} · 按小区编号排序</span>
      </div>
    </template>

    <template v-else>
      <div class="pc-heat-body">
        <div class="pc-heat-y">
          <span>{{ plots[0]?.code }}</span>
          <span>{{ plots[Math.floor(plots.length / 2)]?.code }}</span>
          <span>{{ plots[plots.length - 1]?.code }}</span>
        </div>
        <svg
          class="pc-heat"
          :viewBox="`0 0 ${heatW} ${heatH}`"
          preserveAspectRatio="none"
          role="img"
          :aria-label="`${traitMeta?.name || ''} 小区 × 观测日热力图`"
        >
          <g v-for="(row, ri) in heatRows" :key="row.code">
            <rect
              v-for="(v, ci) in row.cells"
              :key="ci"
              :x="ci * CW"
              :y="ri * CH"
              :width="CW"
              :height="CH"
              :fill="heatFill(v)"
            >
              <title>{{ row.code }} · {{ dates[ci] || '' }} · {{ v == null ? '无数据' : v.toFixed(1) }}</title>
            </rect>
          </g>
          <rect
            v-if="dateIdx >= 0 && dateIdx < dates.length"
            :x="dateIdx * CW"
            y="0"
            :width="CW"
            :height="heatH"
            fill="rgba(26,26,46,.14)"
            pointer-events="none"
          />
        </svg>
      </div>
      <div class="pc-heat-axis">
        <span v-for="(d, i) in dateTicks" :key="`${d}-${i}`">{{ d }}</span>
      </div>
      <div class="pc-legend">
        <span>{{ traitMin.toFixed(1) }}</span>
        <span class="pc-legend-bar" :style="{ background: heatGradient }"></span>
        <span>{{ traitMax.toFixed(1) }}</span>
        <span class="pc-legend-note">行 = 小区（{{ plots[0]?.code }} → {{ plots[plots.length - 1]?.code }}），列 = 观测日</span>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Sparkline from './Sparkline.vue'
import type { Plot, TraitKey, TraitMeta } from '../../api/agri'
import { traitColor, shortDate } from '../../views/agri/agriUtils'

const props = defineProps<{
  plots: Plot[]
  dates: string[]
  traits: TraitMeta[]
  dateIdx: number
  selectedCode: string
}>()

type Mode = 'trend' | 'bar' | 'heat'
const modes: Array<{ key: Mode; label: string }> = [
  { key: 'trend', label: '趋势' },
  { key: 'bar', label: '小区对比' },
  { key: 'heat', label: '热力图' },
]
const mode = ref<Mode>('trend')
const traitKey = ref<TraitKey>(props.traits[0]?.key || '')

watch(
  () => props.traits,
  (list) => {
    if (!list.some((t) => t.key === traitKey.value)) traitKey.value = list[0]?.key || ''
  }
)

const CW = 8
const CH = 6

const traitMeta = computed(() => props.traits.find((t) => t.key === traitKey.value) || null)
const currentPlot = computed(() => props.plots.find((p) => p.code === props.selectedCode) || null)
const currentDate = computed(() => props.dates[props.dateIdx] || '')

const rangeText = computed(() =>
  traitValues.value.length ? `${traitMin.value.toFixed(1)} – ${traitMax.value.toFixed(1)}` : '—'
)
const note = computed(() => {
  if (mode.value === 'trend') return `${props.traits.length} 个性状 · 小区 ${props.selectedCode || '—'}`
  const name = traitMeta.value?.name || '—'
  if (mode.value === 'bar')
    return `${currentDate.value} · ${name} · ${props.plots.length} 个小区 · 色阶 ${rangeText.value}`
  return `${currentDate.value} 当前 · ${name} · 色阶 ${rangeText.value}`
})

function seriesOf(key: TraitKey): number[] {
  const p = currentPlot.value
  if (!p) return []
  return props.dates.map((d) => p.series[key]?.[d]).filter((v): v is number => Number.isFinite(v))
}

function valueText(key: TraitKey): string {
  const v = currentPlot.value?.series[key]?.[currentDate.value]
  return Number.isFinite(v) ? (v as number).toFixed(1) : '—'
}

// 折线经过的缺失日期会被过滤，需换算当前日期在过滤后序列中的下标
function markerIndexOf(key: TraitKey): number {
  const p = currentPlot.value
  if (!p) return -1
  let count = 0
  const end = Math.min(props.dateIdx, props.dates.length - 1)
  for (let i = 0; i <= end; i++) {
    if (Number.isFinite(p.series[key]?.[props.dates[i]])) count++
  }
  return count - 1
}

const traitValues = computed(() => {
  const key = traitKey.value
  const out: number[] = []
  props.plots.forEach((p) => {
    props.dates.forEach((d) => {
      const v = p.series[key]?.[d]
      if (Number.isFinite(v)) out.push(v as number)
    })
  })
  return out
})
const traitMin = computed(() => (traitValues.value.length ? Math.min(...traitValues.value) : 0))
const traitMax = computed(() => (traitValues.value.length ? Math.max(...traitValues.value) : 1))

function barValue(p: Plot): number | null {
  const v = p.series[traitKey.value]?.[currentDate.value]
  return Number.isFinite(v) ? (v as number) : null
}
function barValueText(p: Plot): string {
  const v = barValue(p)
  return v == null ? '无数据' : `${v.toFixed(1)} ${traitMeta.value?.unit || ''}`
}
function barHeight(p: Plot): string {
  const v = barValue(p)
  if (v == null) return '1px'
  const span = traitMax.value - traitMin.value || 1
  return `${Math.max(2, ((v - traitMin.value) / span) * 100)}%`
}
function barColor(p: Plot): string {
  const v = barValue(p)
  if (v == null) return '#e3ddcf'
  return traitColor(v, traitKey.value, traitMin.value, traitMax.value)
}

const heatRows = computed(() =>
  props.plots.map((p) => ({
    code: p.code,
    cells: props.dates.map((d) => {
      const v = p.series[traitKey.value]?.[d]
      return Number.isFinite(v) ? (v as number) : null
    }),
  }))
)
const heatW = computed(() => Math.max(1, props.dates.length) * CW)
const heatH = computed(() => Math.max(1, props.plots.length) * CH)

function heatFill(v: number | null): string {
  if (v == null) return '#ebe5d8'
  return traitColor(v, traitKey.value, traitMin.value, traitMax.value)
}

const barMidText = computed(() => ((traitMin.value + traitMax.value) / 2).toFixed(1))

const dateTicks = computed(() => {
  const n = props.dates.length
  if (!n) return []
  return [0, Math.round((n - 1) / 4), Math.round((n - 1) / 2), Math.round((n - 1) * 3 / 4), n - 1].map(
    (i) => props.dates[i]
  )
})

const heatGradient = computed(() => {
  const min = traitMin.value
  const max = traitMax.value
  const stops = [0, 0.25, 0.5, 0.75, 1].map((t) =>
    traitColor(min + (max - min) * t, traitKey.value, min, max)
  )
  return `linear-gradient(90deg, ${stops.join(',')})`
})
</script>
