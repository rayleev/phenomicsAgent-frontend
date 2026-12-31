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
          <div class="ag-ws-cards">
            <div class="ag-ws-card">
              <div class="c-head"><span>性状</span></div>
              <div class="c-value">{{ traits.length }}<small> 类</small></div>
              <div class="c-traits">
                <span v-for="t in traits" :key="t.key" class="c-trait">{{ t.name }}</span>
              </div>
              <div class="c-sub">
                {{ dataset!.dates[0]?.slice(5) }} → {{ dataset!.dates[dataset!.dates.length - 1]?.slice(5) }}
                · {{ dataset!.dates.length }} 个观测日 · {{ fmtNum(dataset!.observations) }} 条记录
              </div>
            </div>
            <div class="ag-ws-card muted">
              <div class="c-head"><span>种养措施</span><span class="c-tag">待接入</span></div>
              <div class="c-placeholder">接口完善后展示灌溉、施肥、喷药等农事记录</div>
            </div>
            <div class="ag-ws-card clickable" @click="goRelated('weather')">
              <div class="c-head"><span>气象</span><span class="c-go">→</span></div>
              <div class="c-value">{{ periodAvgT }}<small> °C</small></div>
              <div class="c-sub">试验期均温 · 平均湿度 {{ periodRh }}%</div>
              <div class="c-sub">
                累计降水 {{ periodRain }} mm · ≥1 mm 降水日 {{ periodRainDays }} 天
              </div>
              <div class="c-sub">最高 {{ periodTMax }}°C / 最低 {{ periodTMin }}°C · {{ periodDays }} 天</div>
            </div>
            <div class="ag-ws-card clickable" @click="goRelated('soil')">
              <div class="c-head"><span>土壤</span><span class="c-go">→</span></div>
              <div class="c-value">{{ soilMain }}</div>
              <div class="c-sub">{{ soilOrder }} · 覆盖 {{ soilPlotCount }} 个小区</div>
              <div class="c-sub">{{ soilSubclassCount }} 种亚类 · {{ soilPlots.length }} 个采样点</div>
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
              <div class="ag-ortho">
                <RiceCogMap
                  class="ag-rice-cog-map"
                  :plots="cogPlots"
                  :date="imageryHasDate ? currentDate : ''"
                  :imagery-enabled="imageryEnabled"
                  :imagery-available="imageryAvailable"
                  :layer-dimmed="activeLayer !== 'rgb'"
                  :show-labels="showLabels"
                  :show-area="showArea"
                  :show-layer-values="showLayerValues && activeLayer !== 'rgb'"
                  @select="onPlotClick"
                  @status="onCogStatus"
                  @ready="onCogReady"
                />
                <div
                  class="ag-ortho-zoom"
                >
                  <button type="button" class="ag-oz-btn" title="放大" @click="cogZoomIn">＋</button>
                  <button type="button" class="ag-oz-btn" title="缩小" @click="cogZoomOut">－</button>
                  <button type="button" class="ag-oz-btn" title="复位" @click="cogReset">⟲</button>
                  <button
                    v-if="imageryAvailable"
                    type="button"
                    class="ag-oz-btn ag-oz-toggle"
                    :class="{ active: imageryEnabled && activeLayer === 'rgb' }"
                    title="叠加/隐藏当日无人机真彩色影像"
                    @click="imageryEnabled = !imageryEnabled"
                  >
                    影
                  </button>
                  <button
                    type="button"
                    class="ag-oz-btn ag-oz-toggle ag-oz-wide"
                    :class="{ active: showLabels }"
                    title="显示或隐藏小区编号与面积"
                    @click="showLabels = !showLabels"
                  >
                    编号
                  </button>
                  <button
                    type="button"
                    class="ag-oz-btn ag-oz-toggle ag-oz-wide"
                    :class="{ active: showLabels && showArea }"
                    :disabled="!showLabels"
                    title="显示或隐藏小区面积"
                    @click="showArea = !showArea"
                  >
                    面积
                  </button>
                  <button
                    type="button"
                    class="ag-oz-btn ag-oz-toggle ag-oz-wide"
                    :class="{ active: showLabels && showLayerValues && activeLayer !== 'rgb' }"
                    :disabled="!showLabels || activeLayer === 'rgb'"
                    :title="activeLayer === 'rgb' ? '切换到性状图层后可显示当日数值' : '在每个小区显示当前性状当日数值'"
                    @click="showLayerValues = !showLayerValues"
                  >
                    数值
                  </button>
                </div>
                <div class="ag-ortho-stamp">
                  {{ currentDate }} · {{ layerName }}<template v-if="cogStatus || imageryStamp"> · {{ cogStatus || imageryStamp }}</template>
                </div>
                <div
                  v-if="imageryServiceError"
                  class="ag-ortho-img-status is-error"
                >
                  影像目录暂不可用
                </div>
                <div v-else-if="cogStatus || imageryStatusText" class="ag-ortho-img-status">{{ cogStatus || imageryStatusText }}</div>
                <div class="ag-ortho-compass east" title="北向朝右">N</div>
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
                    <template v-if="imageryEnabled && imageryAvailable && imageryHasDate">
                      无人机真彩色影像（{{ currentDate.slice(5) }}，{{ imageryLoadedCount }} 个小区）· 按真实经纬度叠加，北向朝右
                    </template>
                    <template v-else-if="imageryAvailable && !imageryHasDate">
                      该日期无无人机影像 · 示意底图（影像覆盖 {{ imageryDateRange }}）
                    </template>
                    <template v-else>
                      示意正射底图 · 按小区真实经纬度排布，北向朝右
                    </template>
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
                  <div class="ag-ins-weather">
                    <div class="ag-ins-label">当日气象 · {{ currentDate }}</div>
                    <div class="ag-ins-w-row">
                      <span>均温 <b>{{ currentWeather ? currentWeather.t_mean + '°C' : '—' }}</b></span>
                      <span>降水 <b>{{ currentWeather ? currentWeather.precip + ' mm' : '—' }}</b></span>
                      <span>湿度 <b>{{ currentWeather ? currentWeather.rh_mean + '%' : '—' }}</b></span>
                    </div>
                  </div>
                </div>

                <div class="ag-ins-ind">
                  <div v-for="t in traits" :key="t.key" class="ag-ind-row">
                    <span class="ag-ind-name">{{ t.name }}</span>
                    <span class="ag-ind-val">
                      {{ metricText(t.key) }}<small>{{ t.unit }}</small>
                    </span>
                    <span class="ag-delta" :class="deltaOf(t.key).dir">{{ deltaOf(t.key).text }}</span>
                  </div>
                </div>
              </div>

              <PlotCharts
                :plots="dataset!.plots"
                :dates="dataset!.dates"
                :traits="traits"
                :date-idx="dateIdx"
                :selected-code="selectedPlot.code"
              />
            </section>
          </div>

          <div class="ag-foot-note">
            <template v-if="imageryAvailable">
              真彩色图层为无人机正射影像（2025-07-14 后，按小区真实坐标叠加）；卷叶评分为 RGB 模型预测，生物量与含水量为基于历史实测训练的模型预测。
            </template>
            <template v-else>
              无人机正射影像为示意底图；卷叶评分为 RGB 模型预测，生物量与含水量为基于历史实测训练的模型预测。
            </template>
          </div>
        </template>
      </template>
    </div>

    <AgentAssistant :context="title" :chat-context="agentContext" :services="AGRI_AGENT_SERVICES" />
  </AgriLayout>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AgriLayout from '../../components/agri/AgriLayout.vue'
import AgentAssistant from '../../components/agri/AgentAssistant.vue'
import PlotCharts from '../../components/agri/PlotCharts.vue'
import { AGRI_AGENT_SERVICES } from '../../config/agri'
import {
  getLocations,
  getSoilAtPlots,
  getStudies,
  getStudyDataset,
  getTrials,
  getWeatherDaily,
  getWeatherStation,
  type Plot,
  type SoilAtPlot,
  type Study,
  type StudyDataset,
  type TraitKey,
  type TraitMeta,
  type Trial,
  type WeatherDaily,
} from '../../api/agri'
import { useAgriContext } from '../../composables/useAgriContext'
import { useRiceImagery, type StacItem } from '../../composables/useRiceImagery'
import RiceCogMap, { type RiceCogPlot } from '../../components/agri/RiceCogMap.vue'
import { cropMeta, fmtNum, traitColor, traitRampMeta } from './agriUtils'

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
const locationCoords = ref<[number, number] | null>(null)

const selectedCode = ref('')
const dateIdx = ref(0)
const activeLayer = ref<LayerKey>('rgb')
const playing = ref(false)
let playTimer: ReturnType<typeof setInterval> | null = null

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

/* ── 无人机真彩色影像（仅 2025 水稻抗旱试验接入 STAC rs-rice-2025） ── */
const RICE_TRIAL_ID = '42f22e1b-9b41-4398-9684-53dfd32ca765'
const imagery = useRiceImagery(() => String(route.params.trialId || ''))
const imageryEnabled = ref(true)
const showLabels = ref(true)
const showArea = ref(true)
const showLayerValues = ref(false)
const imageryAvailable = computed(
  () => String(route.params.trialId || '') === RICE_TRIAL_ID && imagery.availableDates.value.length > 0
)
const imageryHasDate = computed(
  () => imageryAvailable.value && imagery.hasDate(currentDate.value)
)
const imageryDateRange = computed(() => {
  const ds = imagery.availableDates.value
  return ds.length ? `${ds[0].slice(5)} ~ ${ds[ds.length - 1].slice(5)}` : ''
})
const imageryLoadedCount = computed(() =>
  cogTotal.value > 0 ? cogReadyCount.value : imagery.loadedCount.value
)
const imageryServiceError = computed(() => imagery.serviceError.value)
const cogStatus = ref('')
const cogReadyCount = ref(0)
const cogFailedCount = ref(0)
const cogTotal = ref(0)
let cogController: { zoomIn: () => void; zoomOut: () => void; reset: () => void } | null = null
function onCogStatus(payload: { text: string; ready: number; failed: number; total: number }) {
  cogStatus.value = payload.text
  cogReadyCount.value = payload.ready
  cogFailedCount.value = payload.failed
  cogTotal.value = payload.total
}
function onCogReady(controller: typeof cogController) {
  cogController = controller
}
function cogZoomIn() {
  cogController?.zoomIn()
}
function cogZoomOut() {
  cogController?.zoomOut()
}
function cogReset() {
  cogController?.reset()
}
/** 当日影像小区总数（用于判断是否仍在加载） */
const imageryTotal = computed(() =>
  imageryHasDate.value ? imagery.plotsOfDate(currentDate.value).length : 0
)
const imageryLoading = computed(() => {
  if (!imageryHasDate.value) return false
  if (cogTotal.value > 0) {
    return cogReadyCount.value + cogFailedCount.value < cogTotal.value
  }
  return imagery.loadedCount.value + imagery.failedCount.value < imageryTotal.value
})
const imageryStatusText = computed(() => {
  if (!imageryAvailable.value || !imageryEnabled.value) return ''
  if (!imageryHasDate.value) return ''
  if (imageryLoading.value && imageryLoadedCount.value === 0) return '影像加载中…'
  if (imageryLoading.value) {
    const total = cogTotal.value || imageryTotal.value
    return `影像加载中 ${imageryLoadedCount.value}/${total}…`
  }
  const failed = cogTotal.value > 0 ? cogFailedCount.value : imagery.failedCount.value
  if (failed > 0) {
    return `已叠加 ${imageryLoadedCount.value} 个小区 · ${failed} 景读取失败`
  }
  return ''
})
const imageryStamp = computed(() => {
  if (!imageryAvailable.value || !imageryEnabled.value) return ''
  if (!imageryHasDate.value) return '当日无影像'
  if (imageryLoading.value) {
    const total = cogTotal.value || imageryTotal.value
    return `影像 ${imageryLoadedCount.value}/${total}`
  }
  return imageryLoadedCount.value ? `影像 ${imageryLoadedCount.value}` : ''
})

const periodText = computed(() =>
  study.value ? `${study.value.startDate} → ${study.value.endDate}` : '—'
)
const hasData = computed(
  () => !!dataset.value && dataset.value.plots.length > 0 && dataset.value.dates.length > 0
)
const traits = computed<TraitMeta[]>(() => dataset.value?.traits || [])
const status = computed(() =>
  hasData.value
    ? { text: '观测完成', type: 'done' }
    : { text: '观测数据待接入', type: 'pending' }
)

/* ── 图层 ── */
const layers = computed<Array<{ key: LayerKey; name: string }>>(() => [
  { key: 'rgb', name: '真彩色' },
  ...traits.value.map((t) => ({ key: t.key, name: t.name })),
])

const layerMeta = computed(() => traits.value.find((t) => t.key === activeLayer.value) || null)
const layerName = computed(() =>
  activeLayer.value === 'rgb' ? '真彩色' : layerMeta.value?.name || '真彩色'
)
const layerHint = computed(() =>
  activeLayer.value === 'rgb'
    ? '示意正射底图'
    : `${layerMeta.value?.unit || ''} · ${layerMeta.value?.note || ''}`
)

/** 不同指标量级差异很大，标签按数据量级保留小数，避免长文本压盖小区。 */
function formatLayerValue(value: number): string {
  const abs = Math.abs(value)
  const decimals = abs >= 100 ? 0 : abs >= 10 ? 1 : abs >= 1 ? 2 : 3
  return value.toFixed(decimals)
}
const currentDate = computed(() => dataset.value?.dates[dateIdx.value] || '')
// 供 Agent助手 限定在当前试验范围内回答
const agentContext = computed(() => ({
  trialId: String(route.params.trialId || ''),
  studyId: study.value?.studyDbId || '',
  trialName: title.value,
  crop: cropCn.value,
  location: locationName.value,
  period: study.value ? `${study.value.startDate} ~ ${study.value.endDate}` : '',
  currentDate: currentDate.value,
  // 汇总信息直接给助手，避免为"有哪些性状/多少小区"去拉全量观测
  traits: dataset.value ? dataset.value.traits.map((t) => t.name).join('、') : '',
  plotCount: dataset.value ? dataset.value.plots.length : '',
  dateCount: dataset.value ? dataset.value.dates.length : '',
  observationCount: dataset.value ? dataset.value.observations : '',
}))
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
  const ramp = traitRampMeta(key)
  const stops = ramp.stops.map(([t, color]) => `${color} ${Math.round(t * 100)}%`).join(',')
  const dec = max < 20 ? 1 : 0
  return {
    stops,
    min: min.toFixed(dec),
    max: max.toFixed(dec),
    hint: `${layerMeta.value.unit || '数值'} · ${ramp.label}`,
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
        compact: boolean
        code: string
        areaText: string
        geoWM: number
        geoHM: number
      }>,
      blockBoxes: [] as Array<{
        key: string
        x: number
        y: number
        w: number
        h: number
        label: string
        labelWidth: number
        color: string
      }>,
    }
  }
  const W = 900
  const H = 520
  const L = 48
  const R = 26
  const T = 40
  const B = 34
  const blocks = new Map<string, Plot[]>()
  // 地理坐标 -> SVG 坐标的投影（仅 geo 分支可用于影像 bbox 精确定位）
  let projectGeo: ((lon: number, lat: number) => [number, number]) | null = null
  plots.forEach((p) => {
    const key = p.block || '—'
    blocks.set(key, [...(blocks.get(key) || []), p])
  })

  // 后端 geoCoordinates 为空时会被解析成 0：此时改用 positionCoordinateX/Y（全局行/列号，X=行、Y=列）
  // 直接铺网格，避免所有小区叠在原点。
  const hasGeo = plots.some((p) => p.lat !== 0 || p.lon !== 0)

  let raw: Array<{ p: Plot; x: number; y: number; w: number; h: number; geoWM: number; geoHM: number }>
  let proj: (x: number, y: number) => [number, number]
  let scale = 1

  if (!hasGeo) {
    const maxRow = Math.max(...plots.map((p) => p.row))
    const maxCol = Math.max(...plots.map((p) => p.col))
    // 画布横向更宽，行号铺在 x 轴、列号铺在 y 轴，格子能更大
    const cell = Math.min((W - L - R) / maxRow, (H - T - B) / maxCol)
    const offX = L + ((W - L - R) - maxRow * cell) / 2
    const offY = T + ((H - T - B) - maxCol * cell) / 2
    // 0.9 给相邻小区留缝，保证格子之间可见分隔
    scale = cell
    proj = (row, col) => [offX + (row - 0.5) * cell, offY + (col - 0.5) * cell]
    raw = plots.map((p) => ({ p, x: p.row, y: p.col, w: 0.9, h: 0.9, geoWM: 0, geoHM: 0 }))
  } else {
    const lat0 = plots.reduce((a, p) => a + p.lat, 0) / plots.length
    const mx = 111320 * Math.cos((lat0 * Math.PI) / 180)
    const my = 110540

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

    raw = plots.map((p) => {
      const d = dims.get(p.block || '—') || { w: 3, h: 3 }
      return { p, x: p.lat * my, y: -p.lon * mx, w: d.w, h: d.h, geoWM: d.w, geoHM: d.h }
    })

    const minX = Math.min(...raw.map((r) => r.x - r.w / 2))
    const maxX = Math.max(...raw.map((r) => r.x + r.w / 2))
    const minY = Math.min(...raw.map((r) => r.y - r.h / 2))
    const maxY = Math.max(...raw.map((r) => r.y + r.h / 2))
    const spanX = Math.max(1e-6, maxX - minX)
    const spanY = Math.max(1e-6, maxY - minY)
    scale = Math.min((W - L - R) / spanX, (H - T - B) / spanY)
    const offX = L + ((W - L - R) - spanX * scale) / 2
    const offY = T + ((H - T - B) - spanY * scale) / 2
    proj = (x, y) => [offX + (x - minX) * scale, offY + (y - minY) * scale]
    // raw 坐标约定为 x = lat * my, y = -lon * mx，反解经纬度后复用同一投影
    projectGeo = (lon: number, lat: number) => proj(lat * my, -lon * mx)
  }

  const shapes = raw.map(({ p, x, y, w, h, geoWM, geoHM }, index) => {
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
      // 窄格（如 block2 约 59 宽）放不下“编号 + 面积”整串，只留编号避免相邻标签叠字；
      // 面积仍可在多边形 <title> 悬停中查看
      compact: dw < 70,
      code: p.code.replace(/^[A-Za-z]+/, ''),
      // 2026 两个试验库里没有面积，显示 0 m² 会误导，直接不展示
      areaText: p.areaSqm > 0 ? `(${p.areaSqm} m²)` : '',
      geoWM,
      geoHM,
    }
  })

  // 每个 block 描一圈虚线外框 + 角标：相邻 block 的小区紧挨时，仅靠白色小区描边难以区分
  const BLOCK_COLORS = ['#4f6f52', '#8a6d3b', '#33687a', '#7a4b5e', '#5b5b8a', '#6f6f3f']
  const blockBoxes = [...blocks.keys()].map((key, i) => {
    const list = raw.filter((r) => (r.p.block || '—') === key)
    let x1 = Infinity
    let y1 = Infinity
    let x2 = -Infinity
    let y2 = -Infinity
    list.forEach((r) => {
      const [ax, ay] = proj(r.x - r.w / 2, r.y - r.h / 2)
      const [ex, ey] = proj(r.x + r.w / 2, r.y + r.h / 2)
      x1 = Math.min(x1, ax)
      y1 = Math.min(y1, ay)
      x2 = Math.max(x2, ex)
      y2 = Math.max(y2, ey)
    })
    // 外框严格贴合小区外沿，不加 padding，避免相邻 block 的外框互相压盖
    const label = `block ${key}`
    return {
      key,
      x: x1,
      y: y1,
      w: x2 - x1,
      h: y2 - y1,
      label,
      labelWidth: label.length * 5.6 + 10,
      color: BLOCK_COLORS[i % BLOCK_COLORS.length],
    }
  })

  return { shapes, blockBoxes, projectGeo }
})

/* ── OpenLayers COG 地图所需小区：按 BrAPI 网格生成近似制图边界 ── */
/**
 * 按 BrAPI 网格中心距还原相邻小区的近似占用矩形。
 * positionCoordinateX/Y 是实验网格坐标；同列/同行中心坐标的中位差就是 pitch，
 * 避免把原始 COG 航带 footprint 或 STAC bbox 外扩余量当成小区边界。
 */
function plotGridDimensionsMeters(plots: Plot[]) {
  const M_LAT = 110540
  const lat0 = plots.reduce((sum, p) => sum + p.lat, 0) / Math.max(1, plots.length)
  const M_LON = 111320 * Math.cos((lat0 * Math.PI) / 180)

  function median(values: number[]) {
    const sorted = values.filter(Number.isFinite).sort((a, b) => a - b)
    if (!sorted.length) return 0
    const mid = Math.floor(sorted.length / 2)
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  }

  // 每个 block 单独量测：试验区内可能同时存在长形小区（P01-P09）和方形小区
  // （P10-P51），不能用全局中位数把两者压成同一种尺寸。
  const blocks = new Map<string, Plot[]>()
  plots.forEach((p) => blocks.set(p.block, [...(blocks.get(p.block) || []), p]))
  const dims = new Map<string, { widthM: number; heightM: number }>()

  blocks.forEach((list) => {
    // 网格坐标可能有跳号（如大小区 X=1/6/11），用坐标差而不是组序计算 pitch。
    function pitch(
      axis: 'gridX' | 'gridY',
      coordinate: 'lat' | 'lon',
      scale: number
    ) {
      const byCoordinate = new Map<number, Plot[]>()
      for (const p of list) {
        const key = p[axis]
        byCoordinate.set(key, [...(byCoordinate.get(key) || []), p])
      }
      const groups = [...byCoordinate.entries()].sort(([a], [b]) => a - b)
      const centers = groups.map(([, plotsInGroup]) =>
        plotsInGroup.reduce((sum, p) => sum + p[coordinate], 0) / plotsInGroup.length
      )
      const samples: number[] = []
      for (let i = 1; i < centers.length; i += 1) {
        const delta = Math.abs(centers[i] - centers[i - 1]) * scale
        if (delta > 0) samples.push(delta)
      }
      return median(samples)
    }

    const xLat = pitch('gridX', 'lat', M_LAT)
    const yLat = pitch('gridY', 'lat', M_LAT)
    const xLon = pitch('gridX', 'lon', M_LON)
    const yLon = pitch('gridY', 'lon', M_LON)
    // 地面矩形固定以经度方向为宽、纬度方向为高；网格 X/Y 仅用于判断哪个
    // 坐标编号沿哪个地理轴变化，避免把网格编号顺序误当成宽高顺序。
    const latPitch = Math.max(xLat, yLat)
    const lonPitch = Math.max(xLon, yLon)

    let widthM = lonPitch > 0 ? lonPitch : 2.2
    let heightM = latPitch > 0 ? latPitch : 2.2

    // 相邻中心距包含小区间田埂/间隙；制图矩形取 pitch 的 98%，避免边框重合。
    // areaSqm 作为数据字段在详情/档案中展示，不用它把矩形放大到超过实测间距。
    widthM *= 0.98
    heightM *= 0.98
    list.forEach((p) => dims.set(p.code, { widthM, heightM }))
  })

  return dims
}

const gridDimensions = computed(() => plotGridDimensionsMeters(dataset.value?.plots || []))

const cogPlots = computed<RiceCogPlot[]>(() =>
  layout.value.shapes.map((shape) => {
    const p = shape.plot
    const item: StacItem | undefined = imageryHasDate.value
      ? imagery.stacItemOf(currentDate.value, p.code)
      : undefined
    const dims = gridDimensions.value.get(p.code) ?? { widthM: 2.2, heightM: 2.2 }
    const layerValue = activeLayer.value === 'rgb'
      ? null
      : p.series[activeLayer.value]?.[currentDate.value]
    return {
      code: p.code,
      labelCode: shape.code,
      areaText: shape.areaText,
      layerValueText: Number.isFinite(layerValue) ? formatLayerValue(layerValue as number) : '',
      block: p.block,
      lon: p.lon,
      lat: p.lat,
      selected: p.code === selectedCode.value,
      showLabel: shape.showLabel,
      compact: shape.compact,
      fill: fillOf(p, shape.index),
      item,
      ...dims,
    }
  })
)

function onPlotClick(code: string) {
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
const periodTMax = computed(() =>
  periodDays.value ? Math.max(...periodWeather.value.map((d) => d.t_max)).toFixed(1) : '—'
)
const periodTMin = computed(() =>
  periodDays.value ? Math.min(...periodWeather.value.map((d) => d.t_min)).toFixed(1) : '—'
)
const periodRh = computed(() => {
  if (!periodDays.value) return '—'
  return (periodWeather.value.reduce((a, d) => a + d.rh_mean, 0) / periodDays.value).toFixed(0)
})
// 气象学常用口径：日降水 ≥1 mm 记为降水日（再分析数据 0~1 mm 多为微量）
const periodRainDays = computed(() => periodWeather.value.filter((d) => d.precip >= 1).length)
// 卡片展示：覆盖小区数最多的亚类 / 土纲
const soilMain = computed(() => {
  const counts = new Map<string, number>()
  soilPlots.value.forEach((s) => {
    if (s.subclass_name) counts.set(s.subclass_name, (counts.get(s.subclass_name) || 0) + 1)
  })
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
  return top ? top[0] : '暂无土壤分类'
})
const soilOrder = computed(() => {
  const order = soilPlots.value.find((s) => s.order_name)?.order_name
  return order || '暂无土壤采样'
})
const soilPlotCount = computed(
  () => new Set(soilPlots.value.map((s) => s.plot_code).filter(Boolean)).size
)
const soilSubclassCount = computed(
  () => new Set(soilPlots.value.map((s) => s.subclass_name).filter(Boolean)).size
)

function setLayer(key: LayerKey) {
  activeLayer.value = key
  // 进入性状图层默认打开数值，满足“颜色 + 具体值”的读图需求；
  // 用户随后手动关闭后，切日期不会反复打扰。
  if (key !== 'rgb') showLayerValues.value = true
}

function goRelated(kind: 'weather' | 'soil') {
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
  try {
    const id = String(route.params.trialId || '')
    const [trials, studies, locations] = await Promise.all([
      getTrials(),
      getStudies(),
      getLocations(),
    ])
    trial.value = trials.find((t) => t.trialDbId === id) || null
    study.value =
      studies.find((s) => s.studyDbId === id) || studies.find((s) => s.trialDbId === id) || null

    const loc = locations.find((l) => l.locationDbId === study.value?.locationDbId)
    const coords = loc?.coordinates?.geometry?.coordinates
    locationCoords.value = coords ? [coords[0], coords[1]] : null

    dataset.value = await getStudyDataset(id)
    selectedCode.value = dataset.value.plots[0]?.code || ''
    dateIdx.value = 0
    activeLayer.value = 'rgb'

    // 水稻抗旱试验：加载无人机影像目录（失败只影响影像图层，不阻塞工作台）
    if (id === RICE_TRIAL_ID) {
      imagery.init().catch(() => {})
    }

    if (!hasData.value) {
      loading.value = false
      return
    }

    try {
      const [soil, stationRow] = await Promise.all([
        getSoilAtPlots(id),
        getWeatherStation(),
      ])
      soilPlots.value = soil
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

/* 时间轴切换：重置当日缩略图加载计数；实际图片由模板 <image> 发起并经 HTTP 缓存复用 */
watch(
  [currentDate, imageryAvailable, imageryEnabled],
  () => {
    if (!imageryAvailable.value || !imageryEnabled.value) return
    const date = currentDate.value
    if (!date || !imagery.hasDate(date)) return
    imagery.beginDate(date)
  },
  { immediate: true }
)

load()
</script>
