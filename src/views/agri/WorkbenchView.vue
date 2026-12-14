<template>
  <AgriLayout title="试验工作台">
    <div class="ag-page">
      <div v-if="loading" class="ag-loading">正在载入试验与小区数据…</div>
      <div v-else-if="error" class="ag-error">{{ error }}</div>

      <template v-else>
        <div class="ag-ws-head">
          <div>
            <button class="ag-btn sm" @click="router.push('/agri/trials')">← 返回试验管理</button>
            <h1 class="ag-ws-title">{{ title }}</h1>
            <div class="ag-ws-meta">
              <span class="ag-tag" :style="cropStyle">{{ cropCn }}</span>
              <span class="ag-tag">{{ locationName }}</span>
              <span class="ag-status" :class="status.type">{{ status.text }}</span>
            </div>
          </div>
          <div class="ag-ws-range ag-mono">{{ periodText }}</div>
        </div>

        <div v-if="auxError" class="ag-error">{{ auxError }}</div>

        <div v-if="!hasData" class="ag-card">
          <div class="ag-empty">
            <div class="e-ico">🛰</div>
            <h4>该试验暂无观测 / 影像数据</h4>
            <p>待观测数据与无人机影像就绪后，<br>工作台将自动呈现影像叠加、小区档案与时间轴。</p>
          </div>
        </div>

        <template v-else>
          <div class="ag-stat-row ag-ws-stats">
            <div class="ag-stat">
              <div class="s-label">观测单元</div>
              <div class="s-value">{{ dataset!.plots.length }}<small> plot</small></div>
            </div>
            <div class="ag-stat">
              <div class="s-label">关键影像日</div>
              <div class="s-value">{{ dataset!.dates.length }}<small> 天</small></div>
            </div>
            <div class="ag-stat">
              <div class="s-label">观测记录</div>
              <div class="s-value">{{ fmtNum(dataset!.observations) }}<small> 条</small></div>
            </div>
            <div class="ag-stat">
              <div class="s-label">可叠加指标</div>
              <div class="s-value">{{ AGRI_TRAITS.length }}<small> 项</small></div>
            </div>
          </div>

          <div class="ag-ws-card">
            <div class="ag-ws-toolbar">
              <div class="ag-ws-toolbar-title">无人机正射影像 · 小区数据叠加</div>
              <div class="ag-tabs ag-layer-tabs">
                <button
                  v-for="l in layers"
                  :key="l.key"
                  class="ag-layer-tab"
                  :class="{ active: activeLayer === l.key }"
                  @click="setLayer(l.key)"
                >
                  {{ l.name }}
                </button>
              </div>
              <span class="ag-spacer"></span>
              <span class="ag-card-sub">{{ layerHint }}</span>
            </div>

            <div class="ag-ortho-wrap">
              <div
                ref="orthoEl"
                class="ag-ortho"
                :class="{ zoomed: orthoScale > 1, dragging }"
                @wheel.prevent="onWheel"
                @pointerdown="onPointerDown"
                @pointermove="onPointerMove"
                @pointerup="onPointerUp"
                @pointercancel="onPointerUp"
              >
                <div class="ag-ortho-inner" :style="orthoTransform">
                  <svg class="ag-ortho-map" viewBox="0 0 900 520" role="img" aria-label="无人机正射影像与小区叠加">
                    <defs>
                      <linearGradient id="agOrthoBg" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stop-color="#e8edda" />
                        <stop offset="1" stop-color="#d5dfc3" />
                      </linearGradient>
                    </defs>
                    <rect width="900" height="520" fill="url(#agOrthoBg)" />
                    <rect x="16" y="16" width="868" height="488" rx="8" fill="#dde5ce" stroke="#c9d3b8" />
                    <rect x="16" y="16" width="868" height="8" fill="#b9cfd4" opacity=".7" />
                    <rect x="16" y="496" width="868" height="8" fill="#b9cfd4" opacity=".7" />
                    <line
                      v-for="i in 9"
                      :key="`hl${i}`"
                      x1="34"
                      :y1="42 + i * 44"
                      x2="866"
                      :y2="42 + i * 44"
                      stroke="#c9d3b8"
                      opacity=".45"
                    />
                    <line
                      v-for="i in 5"
                      :key="`vl${i}`"
                      :x1="80 + i * 150"
                      y1="34"
                      :x2="80 + i * 150"
                      y2="492"
                      stroke="#cfd6c0"
                      opacity=".3"
                    />

                    <g v-for="s in layout.shapes" :key="s.plot.code">
                      <polygon
                        class="ag-plot-shape"
                        :points="s.points"
                        :fill="fillOf(s.plot, s.index)"
                        :stroke="s.plot.code === selectedCode ? '#1a1a2e' : 'rgba(255,255,255,.6)'"
                        :stroke-width="s.plot.code === selectedCode ? 2.4 : 0.9"
                        @click.stop="onPlotClick(s.plot.code)"
                      >
                        <title>{{ s.plot.code }} · block {{ s.plot.block }} · {{ layerName }}</title>
                      </polygon>
                      <text
                        v-if="s.showLabel"
                        :x="s.labelX"
                        :y="s.labelY"
                        text-anchor="middle"
                        font-family="monospace"
                        font-size="9.5"
                        fill="rgba(20,32,18,.62)"
                        pointer-events="none"
                      >
                        {{ s.code }}
                      </text>
                    </g>

                    <text
                      v-for="b in layout.blockLabels"
                      :key="b.text"
                      :x="b.x"
                      :y="b.y"
                      font-family="monospace"
                      font-size="10"
                      fill="#6f7a63"
                      pointer-events="none"
                    >
                      {{ b.text }}
                    </text>
                  </svg>
                </div>

                <div class="ag-ortho-zoom">
                  <button type="button" class="ag-oz-btn" title="放大" @click="zoomBy(1.25)">＋</button>
                  <button type="button" class="ag-oz-btn" title="缩小" @click="zoomBy(0.8)">－</button>
                  <button type="button" class="ag-oz-btn" title="复位" @click="resetZoom">⟲</button>
                </div>
                <div class="ag-ortho-stamp">{{ currentDate }} · {{ layerName }}</div>
                <div class="ag-ortho-compass east" title="北向朝右">N</div>
                <div class="ag-ortho-scale"><span></span>20 m</div>
              </div>

              <div class="ag-ortho-foot">
                <div class="ag-ortho-legend">
                  <template v-if="legend">
                    <div class="ag-ortho-legend-bar" :style="{ background: `linear-gradient(90deg, ${legend.stops})` }"></div>
                    <div class="ag-ortho-legend-row">
                      <span>{{ legend.min }}</span>
                      <span>{{ legend.hint }}</span>
                      <span>{{ legend.max }}</span>
                    </div>
                  </template>
                  <div v-else class="ag-ortho-legend-note">
                    示意正射底图 · 按小区真实经纬度排布，北向朝右
                  </div>
                </div>
                <div class="ag-ortho-hint">
                  滚轮缩放、拖动平移影像；点击任意小区查看档案；拖动下方时间轴，查看同一地块指标随生育期的变化。
                </div>
              </div>
            </div>

            <div class="ag-timeline">
              <div class="ag-tl-head">
                <button class="ag-tl-play" :class="{ playing }" @click="togglePlay">
                  {{ playing ? '⏸ 暂停' : '▶ 播放' }}
                </button>
                <div>
                  <span class="ag-tl-label">观测日</span>
                  <span class="ag-tl-date ag-mono">{{ currentDate }}</span>
                </div>
                <div class="ag-tl-weather">
                  <span v-if="currentWeather">
                    均温 <b>{{ currentWeather.t_mean }}°C</b> · 降水 <b>{{ currentWeather.precip }} mm</b> ·
                    湿度 <b>{{ currentWeather.rh_mean }}%</b>
                  </span>
                  <span v-else class="ag-muted">当日气象待接入</span>
                </div>
                <span class="ag-spacer"></span>
                <span class="ag-card-sub">{{ dataset!.dates.length }} 个关键日期 · 影像与观测同步</span>
              </div>
              <input
                class="ag-tl-range"
                type="range"
                min="0"
                :max="dataset!.dates.length - 1"
                step="1"
                :value="dateIdx"
                :style="{ '--pct': sliderPct }"
                @input="onSlide"
              />
              <div class="ag-date-chips">
                <button
                  v-for="(d, i) in dataset!.dates"
                  :key="d"
                  class="ag-date-chip"
                  :class="{ active: i === dateIdx }"
                  @click="dateIdx = i"
                >
                  <span class="ag-dc-dot"></span>{{ d.slice(5) }}
                </button>
              </div>
            </div>

            <section class="ag-inspector">
              <div v-if="!selectedPlot" class="ag-ins-head">
                <div>
                  <h4>小区档案</h4>
                  <div class="d-sub">点击影像中的任意小区查看</div>
                </div>
              </div>
              <div v-else class="ag-ins-cols">
                <div class="ag-ins-side">
                  <div class="ag-ins-head">
                    <div>
                      <h4>{{ selectedPlot.code }}</h4>
                      <div class="d-sub">
                        block {{ selectedPlot.block }} · 第 {{ selectedPlot.row }} 行 / 第
                        {{ selectedPlot.col }} 列 · {{ selectedPlot.areaSqm }} m²
                      </div>
                    </div>
                  </div>
                  <div class="ag-ins-sub">{{ plotSoilText }}</div>
                </div>

                <div class="ag-ins-ind">
                  <div v-for="t in AGRI_TRAITS" :key="t.key" class="ag-ind-row">
                    <span class="ag-ind-name">{{ t.name }}</span>
                    <span class="ag-ind-val">
                      {{ metricText(t.key) }}<small>{{ t.unit }}</small>
                    </span>
                    <span class="ag-delta" :class="deltaOf(t.key).dir">{{ deltaOf(t.key).text }}</span>
                  </div>
                </div>

                <div class="ag-ins-side">
                  <div class="ag-ins-spark">
                    <div class="ag-ins-label">{{ sparkName }} · 全生育期</div>
                    <Sparkline :values="sparkValues" :color="sparkColor" :width="200" :height="44" />
                  </div>
                  <div class="ag-ins-weather">
                    <div class="ag-ins-label">当日气象 · {{ currentDate }}</div>
                    <div class="ag-ins-w-row">
                      <span>均温 <b>{{ currentWeather ? currentWeather.t_mean + '°C' : '—' }}</b></span>
                      <span>降水 <b>{{ currentWeather ? currentWeather.precip + ' mm' : '—' }}</b></span>
                      <span>湿度 <b>{{ currentWeather ? currentWeather.rh_mean + '%' : '—' }}</b></span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <div class="ag-related-grid">
            <div class="ag-related-card">
              <div class="ag-rel-head"><span class="ag-rel-title">气象</span></div>
              <div class="ag-rel-value">{{ periodDays }}<small> 天</small></div>
              <div class="ag-rel-note">试验期均温 {{ periodAvgT }}°C · 累计降水 {{ periodRain }} mm</div>
              <button class="ag-btn sm" @click="goRelated('weather')">查看气象数据 →</button>
            </div>
            <div class="ag-related-card">
              <div class="ag-rel-head"><span class="ag-rel-title">土壤</span></div>
              <div class="ag-rel-value">{{ soilPlots.length }}<small> 小区</small></div>
              <div class="ag-rel-note">{{ soilNote }}</div>
              <button class="ag-btn sm" @click="goRelated('soil')">查看土壤数据 →</button>
            </div>
            <div class="ag-related-card">
              <div class="ag-rel-head"><span class="ag-rel-title">种质资源</span></div>
              <div class="ag-rel-value">{{ fmtNum(germTotal) }}<small> 份</small></div>
              <div class="ag-rel-note">按作物关联，暂未关联小区品种</div>
              <button class="ag-btn sm" @click="goRelated('germplasm')">查看种质资源 →</button>
            </div>
            <div class="ag-related-card">
              <div class="ag-rel-head"><span class="ag-rel-title">地理与影像</span></div>
              <div class="ag-rel-value">{{ regionChain.length }}<small> 级行政区</small></div>
              <div class="ag-rel-note">{{ geoNote }}</div>
              <button class="ag-btn sm" @click="goRelated('geo')">查看地理影像 →</button>
            </div>
          </div>

          <div class="ag-foot-note">
            无人机正射影像为示意底图；卷叶评分为 RGB 模型预测，生物量与含水量为基于历史实测训练的模型预测。
          </div>
        </template>
      </template>
    </div>
  </AgriLayout>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AgriLayout from '../../components/agri/AgriLayout.vue'
import Sparkline from '../../components/agri/Sparkline.vue'
import {
  AGRI_TRAITS,
  getEcoZones,
  getGermplasmTotal,
  getLocations,
  getSoilAtPlots,
  getStudies,
  getStudyDataset,
  getTrials,
  getWeatherDaily,
  getWeatherStation,
  locateRegion,
  type EcoZone,
  type Plot,
  type Region,
  type SoilAtPlot,
  type Study,
  type StudyDataset,
  type TraitKey,
  type Trial,
  type WeatherDaily,
} from '../../api/agri'
import { useAgriContext } from '../../composables/useAgriContext'
import { cropMeta, fmtNum, traitColor } from './agriUtils'

type LayerKey = 'rgb' | TraitKey

const route = useRoute()
const router = useRouter()
const { setContextTrial } = useAgriContext()

const loading = ref(true)
const error = ref('')
const auxError = ref('')
const trial = ref<Trial | null>(null)
const study = ref<Study | null>(null)
const dataset = ref<StudyDataset | null>(null)
const soilPlots = ref<SoilAtPlot[]>([])
const weather = ref<WeatherDaily[]>([])
const ecoZones = ref<EcoZone[]>([])
const regionChain = ref<Region[]>([])
const germTotal = ref(0)
const locationCoords = ref<[number, number] | null>(null)

const selectedCode = ref('')
const dateIdx = ref(0)
const activeLayer = ref<LayerKey>('rgb')
const playing = ref(false)
let playTimer: ReturnType<typeof setInterval> | null = null

/* ── 影像缩放 / 平移 ── */
const orthoEl = ref<HTMLElement | null>(null)
const orthoScale = ref(1)
const orthoX = ref(0)
const orthoY = ref(0)
const dragging = ref(false)
let dragStart = { x: 0, y: 0, moved: 0 }
let suppressClickUntil = 0

/* ── 基础信息 ── */
const title = computed(() => trial.value?.trialName || study.value?.studyName || '试验工作台')
const crop = computed(() => trial.value?.commonCropName || study.value?.commonCropName || '')
const cropCn = computed(
  () => trial.value?.additionalInfo?.cropNameCn || cropMeta(crop.value).cn
)
const cropStyle = computed(() => {
  const meta = cropMeta(crop.value)
  return { background: meta.bg, color: meta.color }
})
const locationName = computed(() => study.value?.locationName || '—')
const periodText = computed(() =>
  study.value ? `${study.value.startDate} → ${study.value.endDate}` : '—'
)
const hasData = computed(
  () => !!dataset.value && dataset.value.plots.length > 0 && dataset.value.dates.length > 0
)
const status = computed(() =>
  hasData.value
    ? { text: '观测完成', type: 'done' }
    : { text: '观测数据待接入', type: 'pending' }
)

/* ── 图层 ── */
const layers: Array<{ key: LayerKey; name: string }> = [
  { key: 'rgb', name: '真彩色' },
  ...AGRI_TRAITS.map((t) => ({ key: t.key, name: t.name })),
]

const layerMeta = computed(() => AGRI_TRAITS.find((t) => t.key === activeLayer.value) || null)
const layerName = computed(() =>
  activeLayer.value === 'rgb' ? '真彩色' : layerMeta.value?.name || '真彩色'
)
const layerHint = computed(() =>
  activeLayer.value === 'rgb'
    ? '示意正射底图'
    : `${layerMeta.value?.unit || ''} · ${layerMeta.value?.note || ''}`
)
const currentDate = computed(() => dataset.value?.dates[dateIdx.value] || '')
const currentWeather = computed(
  () => weather.value.find((d) => d.obs_date === currentDate.value) || null
)

const selectedPlot = computed<Plot | null>(() => {
  const plots = dataset.value?.plots || []
  return plots.find((p) => p.code === selectedCode.value) || plots[0] || null
})

const soilByCode = computed(() => {
  const map = new Map<string, SoilAtPlot>()
  soilPlots.value.forEach((s) => {
    if (s.plot_code && s.subclass_name) map.set(s.plot_code, s)
  })
  return map
})
const plotSoilText = computed(() => {
  const s = selectedPlot.value ? soilByCode.value.get(selectedPlot.value.code) : null
  return s ? `${s.subclass_name}（${s.order_name}）` : '暂无土壤采样类型'
})

function metricValue(key: TraitKey, idx = dateIdx.value): number | null {
  const p = selectedPlot.value
  const date = dataset.value?.dates[idx]
  if (!p || !date) return null
  const v = p.series[key]?.[date]
  return Number.isFinite(v) ? v : null
}
function metricText(key: TraitKey) {
  const v = metricValue(key)
  return v == null ? '—' : v.toFixed(1)
}
function deltaOf(key: TraitKey): { text: string; dir: string } {
  if (dateIdx.value === 0) return { text: '首日', dir: '' }
  const cur = metricValue(key)
  let prev: number | null = null
  for (let i = dateIdx.value - 1; i >= 0; i--) {
    const v = metricValue(key, i)
    if (v != null) {
      prev = v
      break
    }
  }
  if (cur == null || prev == null) return { text: '—', dir: '' }
  const d = cur - prev
  if (Math.abs(d) < 0.005) return { text: '· 0.0', dir: '' }
  return {
    text: `${d > 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(1)}`,
    dir: d > 0 ? 'up' : 'down',
  }
}

const sparkKey = computed<TraitKey>(() =>
  activeLayer.value === 'rgb' ? 'leafRoll' : activeLayer.value
)
const sparkName = computed(
  () => AGRI_TRAITS.find((t) => t.key === sparkKey.value)?.name || '卷叶评分'
)
const sparkColor = computed(
  () => AGRI_TRAITS.find((t) => t.key === sparkKey.value)?.color || '#88b893'
)
const sparkValues = computed(() => {
  const p = selectedPlot.value
  if (!p || !dataset.value) return []
  return dataset.value.dates
    .map((d) => p.series[sparkKey.value]?.[d])
    .filter((v): v is number => Number.isFinite(v))
})

/* ── 配色与图例 ── */
const palette = ['#7f9d6d', '#86a574', '#78965f', '#8fab79', '#6e8c5b', '#93b07c']

const layerValues = computed(() => {
  if (activeLayer.value === 'rgb') return []
  const key = activeLayer.value
  const date = currentDate.value
  return (dataset.value?.plots || [])
    .map((p) => p.series[key]?.[date])
    .filter((v): v is number => Number.isFinite(v))
})

const legend = computed(() => {
  if (activeLayer.value === 'rgb' || !layerValues.value.length || !layerMeta.value) return null
  const key = activeLayer.value
  const vals = layerValues.value
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const stops = [0, 0.2, 0.4, 0.6, 0.8, 1]
    .map((t) => traitColor(min + (max - min) * t, key, min, max))
    .join(',')
  const dec = max < 20 ? 1 : 0
  return {
    stops,
    min: min.toFixed(dec),
    max: max.toFixed(dec),
    hint: `${layerMeta.value.unit} · ${layerMeta.value.note}`,
  }
})

function fillOf(p: Plot, index: number) {
  if (activeLayer.value === 'rgb') return palette[(index * 3 + index % 2) % palette.length]
  const key = activeLayer.value
  const v = p.series[key]?.[currentDate.value]
  if (!Number.isFinite(v)) return '#d9d3c2'
  const vals = layerValues.value
  if (!vals.length) return '#d9d3c2'
  return traitColor(v, key, Math.min(...vals), Math.max(...vals))
}

/* ── 影像几何：按真实经纬度排布 ── */
const layout = computed(() => {
  const plots = dataset.value?.plots || []
  if (!plots.length) {
    return {
      shapes: [] as Array<{
        plot: Plot
        index: number
        points: string
        labelX: number
        labelY: number
        showLabel: boolean
        code: string
      }>,
      blockLabels: [] as Array<{ text: string; x: number; y: number }>,
    }
  }
  const W = 900
  const H = 520
  const L = 48
  const R = 26
  const T = 40
  const B = 34
  const lat0 = plots.reduce((a, p) => a + p.lat, 0) / plots.length
  const mx = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const my = 110540

  const blocks = new Map<string, Plot[]>()
  plots.forEach((p) => {
    const key = p.block || '—'
    blocks.set(key, [...(blocks.get(key) || []), p])
  })

  // 相邻小区的经纬度只差几厘米（定位抖动），直接取中位差会退化成抖动值；
  // 先按 0.5 m 聚类还原真实网格线，再取平均格距作为小区尺寸。
  function axisStep(values: number[], tol: number) {
    const uniq = [...new Set(values.map((v) => +v.toFixed(7)))].sort((a, b) => a - b)
    const groups: number[][] = []
    for (const v of uniq) {
      const last = groups[groups.length - 1]
      if (last && v - last[last.length - 1] < tol) last.push(v)
      else groups.push([v])
    }
    const centers = groups.map((g) => g.reduce((a, b) => a + b, 0) / g.length)
    return centers.length > 1
      ? (centers[centers.length - 1] - centers[0]) / (centers.length - 1)
      : 0
  }

  // 0.92 给相邻小区留出可见间隔
  const dims = new Map<string, { w: number; h: number }>()
  blocks.forEach((list, key) => {
    const wM = (axisStep(list.map((p) => p.lat), 5e-6) * my || 3) * 0.92
    const hM = (axisStep(list.map((p) => p.lon), 5e-6) * mx || 3) * 0.92
    dims.set(key, { w: wM, h: hM })
  })

  const raw = plots.map((p) => {
    const d = dims.get(p.block || '—') || { w: 3, h: 3 }
    return { p, x: p.lat * my, y: -p.lon * mx, w: d.w, h: d.h }
  })

  const minX = Math.min(...raw.map((r) => r.x - r.w / 2))
  const maxX = Math.max(...raw.map((r) => r.x + r.w / 2))
  const minY = Math.min(...raw.map((r) => r.y - r.h / 2))
  const maxY = Math.max(...raw.map((r) => r.y + r.h / 2))
  const spanX = Math.max(1e-6, maxX - minX)
  const spanY = Math.max(1e-6, maxY - minY)
  const scale = Math.min((W - L - R) / spanX, (H - T - B) / spanY)
  const offX = L + ((W - L - R) - spanX * scale) / 2
  const offY = T + ((H - T - B) - spanY * scale) / 2
  const proj = (x: number, y: number): [number, number] => [
    offX + (x - minX) * scale,
    offY + (y - minY) * scale,
  ]

  const shapes = raw.map(({ p, x, y, w, h }, index) => {
    const [cx, cy] = proj(x, y)
    const dw = w * scale
    const dh = h * scale
    const points = [
      `${cx - dw / 2},${cy - dh / 2}`,
      `${cx + dw / 2},${cy - dh / 2}`,
      `${cx + dw / 2},${cy + dh / 2}`,
      `${cx - dw / 2},${cy + dh / 2}`,
    ].join(' ')
    return {
      plot: p,
      index,
      points,
      labelX: cx,
      labelY: cy + 3,
      showLabel: dw > 24 && dh > 14,
      code: p.code.replace(/^[A-Za-z]+/, ''),
    }
  })

  const blockLabels: Array<{ text: string; x: number; y: number }> = []
  blocks.forEach((list, key) => {
    const cs = raw
      .filter((r) => (r.p.block || '—') === key)
      .map((r) => proj(r.x, r.y))
    const bx = Math.min(...cs.map((c) => c[0]))
    const by = Math.min(...cs.map((c) => c[1]))
    blockLabels.push({ text: `block ${key}`, x: Math.max(20, bx - 30), y: Math.max(32, by - 8) })
  })

  return { shapes, blockLabels }
})

/* ── 缩放 / 平移交互 ── */
const orthoTransform = computed(() => ({
  transform: `translate(${orthoX.value}px, ${orthoY.value}px) scale(${orthoScale.value})`,
}))

function clampPan() {
  const el = orthoEl.value
  if (!el) return
  const w = el.clientWidth
  const h = el.clientHeight
  const s = orthoScale.value
  if (s <= 1) {
    orthoX.value = 0
    orthoY.value = 0
    return
  }
  orthoX.value = Math.min(0, Math.max(w - w * s, orthoX.value))
  orthoY.value = Math.min(0, Math.max(h - h * s, orthoY.value))
}

function zoomAt(factor: number, cx?: number, cy?: number) {
  const el = orthoEl.value
  if (!el) return
  const from = orthoScale.value
  const to = Math.min(5, Math.max(1, from * factor))
  if (to === from) return
  const px = cx ?? el.clientWidth / 2
  const py = cy ?? el.clientHeight / 2
  orthoX.value = px - (px - orthoX.value) * (to / from)
  orthoY.value = py - (py - orthoY.value) * (to / from)
  orthoScale.value = to
  clampPan()
}

function zoomBy(factor: number) {
  zoomAt(factor)
}

function resetZoom() {
  orthoScale.value = 1
  orthoX.value = 0
  orthoY.value = 0
}

function onWheel(e: WheelEvent) {
  const el = orthoEl.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX - rect.left, e.clientY - rect.top)
}

function onPointerDown(e: PointerEvent) {
  if (orthoScale.value <= 1) return
  // 缩放控件自身不参与拖拽，否则指针捕获会吞掉按钮点击
  if ((e.target as HTMLElement).closest('.ag-ortho-zoom')) return
  dragging.value = true
  dragStart = { x: e.clientX, y: e.clientY, moved: 0 }
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
}

function onPointerMove(e: PointerEvent) {
  if (!dragging.value) return
  const dx = e.clientX - dragStart.x
  const dy = e.clientY - dragStart.y
  dragStart = { x: e.clientX, y: e.clientY, moved: dragStart.moved + Math.abs(dx) + Math.abs(dy) }
  orthoX.value += dx
  orthoY.value += dy
  clampPan()
}

function onPointerUp() {
  if (!dragging.value) return
  dragging.value = false
  if (dragStart.moved > 5) suppressClickUntil = Date.now() + 150
}

function onPlotClick(code: string) {
  if (Date.now() < suppressClickUntil) return
  selectedCode.value = code
}

/* ── 时间轴 ── */
const sliderPct = computed(() => {
  const n = dataset.value?.dates.length || 1
  return `${n > 1 ? (dateIdx.value / (n - 1)) * 100 : 0}%`
})

function onSlide(e: Event) {
  dateIdx.value = Number((e.target as HTMLInputElement).value) || 0
}

function togglePlay() {
  if (playTimer) {
    clearInterval(playTimer)
    playTimer = null
    playing.value = false
    return
  }
  if (!dataset.value || dataset.value.dates.length < 2) return
  playing.value = true
  playTimer = setInterval(() => {
    const n = dataset.value!.dates.length
    dateIdx.value = (dateIdx.value + 1) % n
  }, 900)
}

function stopPlay() {
  if (playTimer) {
    clearInterval(playTimer)
    playTimer = null
  }
  playing.value = false
}

onUnmounted(stopPlay)

/* ── 关联数据 ── */
const periodWeather = computed(() => weather.value)
const periodDays = computed(() => periodWeather.value.length)
const periodAvgT = computed(() => {
  if (!periodDays.value) return '—'
  const sum = periodWeather.value.reduce((a, d) => a + d.t_mean, 0)
  return (sum / periodDays.value).toFixed(1)
})
const periodRain = computed(() => {
  if (!periodDays.value) return '—'
  return periodWeather.value.reduce((a, d) => a + d.precip, 0).toFixed(0)
})
const soilNote = computed(() => {
  const counts = new Map<string, number>()
  soilPlots.value.forEach((s) => {
    if (s.subclass_name) counts.set(s.subclass_name, (counts.get(s.subclass_name) || 0) + 1)
  })
  const text = [...counts.entries()].map(([name, n]) => `${name} ${n}`).join(' · ')
  return text || '暂无土壤采样数据'
})
const geoNote = computed(() => {
  const zone = ecoZones.value.find((z) => {
    const lv1 = regionChain.value.find((r) => r.level === 1)
    return lv1 ? z.climate_desc.includes(lv1.code) : false
  })
  return `${locationName.value}${zone ? ' · ' + zone.name : ''}`
})

function setLayer(key: LayerKey) {
  activeLayer.value = key
}

function goRelated(kind: 'weather' | 'soil' | 'germplasm' | 'geo') {
  if (!study.value) return
  setContextTrial({
    id: route.params.trialId as string,
    name: title.value,
    crop: crop.value,
    cropCn: cropCn.value,
    location: locationName.value,
    lat: locationCoords.value?.[1] || 0,
    lon: locationCoords.value?.[0] || 0,
    start: study.value.startDate,
    end: study.value.endDate,
  })
  router.push(`/agri/${kind}`)
}

/* ── 载入 ── */
async function load() {
  loading.value = true
  error.value = ''
  auxError.value = ''
  stopPlay()
  resetZoom()
  try {
    const id = String(route.params.trialId || '')
    const [trials, studies, locations, zones] = await Promise.all([
      getTrials(),
      getStudies(),
      getLocations(),
      getEcoZones(),
    ])
    trial.value = trials.find((t) => t.trialDbId === id) || null
    study.value =
      studies.find((s) => s.studyDbId === id) || studies.find((s) => s.trialDbId === id) || null
    ecoZones.value = zones

    const loc = locations.find((l) => l.locationDbId === study.value?.locationDbId)
    const coords = loc?.coordinates?.geometry?.coordinates
    locationCoords.value = coords ? [coords[0], coords[1]] : null

    dataset.value = await getStudyDataset(id)
    selectedCode.value = dataset.value.plots[0]?.code || ''
    dateIdx.value = 0
    activeLayer.value = 'rgb'

    if (!hasData.value) {
      loading.value = false
      return
    }

    try {
      const cropName = crop.value || undefined
      const [soil, stationRow, germ, chain] = await Promise.all([
        getSoilAtPlots(id),
        getWeatherStation(),
        getGermplasmTotal(cropName),
        locationCoords.value
          ? locateRegion(locationCoords.value[1], locationCoords.value[0])
          : Promise.resolve<Region[]>([]),
      ])
      soilPlots.value = soil
      germTotal.value = germ
      regionChain.value = chain
      if (stationRow && study.value) {
        weather.value = await getWeatherDaily(
          stationRow.station_id,
          study.value.startDate,
          study.value.endDate
        )
      }
    } catch (e: any) {
      auxError.value = e?.message || '关联数据载入失败'
    }
  } catch (e: any) {
    error.value = e?.message || '试验数据载入失败'
  } finally {
    loading.value = false
  }
}

watch(
  () => route.params.trialId,
  (id) => {
    if (id) load()
  }
)

load()
</script>
