<template>
  <AgriLayout title="气象与环境">
    <div class="ag-page">
      <div class="ag-hero">
        <div>
          <h1>气象与环境</h1>
          <p>试验基地逐日气象序列；降雨与温度来自最近网格点的再分析数据，非本地气象站实测。</p>
        </div>
        <div class="ag-tabs">
          <button
            v-for="m in months"
            :key="m.key"
            class="ag-tab"
            :class="{ active: month === m.key }"
            @click="month = m.key"
          >
            {{ m.label }}
          </button>
        </div>
      </div>

      <TrialContextBar
        :trial="contextTrial"
        :extra="contextTrial ? `已按试验期 ${contextTrial.start} → ${contextTrial.end} 筛选` : ''"
        @clear="onClearContext"
      />

      <div v-if="error" class="ag-error">{{ error }}</div>
      <div v-if="loading" class="ag-loading">正在载入气象数据…</div>

      <template v-else>
        <div class="ag-grid ag-grid-3">
          <div class="ag-card">
            <div class="ag-card-head">
              <span class="ag-card-title">逐日气温</span>
              <span class="ag-card-sub">{{ rows.length }} 天</span>
              <span class="ag-spacer"></span>
            </div>
            <LineChart
              :labels="labels"
              :series="tempSeries"
              :height="235"
              :y-min="12"
              :y-max="42"
              unit="°C"
            />
            <div style="margin-top: 8px">
              <div class="ag-legend">
                <span v-for="s in tempSeries" :key="s.name">
                  <i :style="{ background: s.color }"></i>{{ s.name }}
                </span>
              </div>
            </div>
          </div>

          <div class="ag-card">
            <div class="ag-card-head">
              <span class="ag-card-title">气象站</span>
              <span class="ag-spacer"></span>
              <span v-if="station" class="ag-tag earth">{{ station.source_type }}</span>
            </div>
            <div v-if="station">
              <dl class="ag-kv" style="grid-template-columns: 76px 1fr; font-size: 11.5px">
                <dt>站点</dt><dd>{{ station.name }}</dd>
                <dt>位置</dt><dd class="ag-mono">{{ station.latitude }}°N, {{ station.longitude }}°E</dd>
                <dt>海拔</dt><dd class="ag-mono">{{ station.elevation }} m</dd>
                <dt>覆盖期</dt><dd class="ag-mono">{{ rows[0]?.obs_date || '—' }} → {{ rows[rows.length - 1]?.obs_date || '—' }}</dd>
              </dl>
              <div class="ag-notice" style="margin-top: 12px; background: var(--rice); border-color: var(--border)">
                <span class="ag-notice-ico" style="font-size: 12px">ℹ</span>
                <div style="font-size: 10.5px">
                  气象为再分析数据汇总，最近网格点约 30.6°N、114.3°E，用于补充试验期环境背景。
                </div>
              </div>
            </div>
            <div v-else class="ag-muted" style="font-size: 12px">暂无气象站信息</div>
          </div>
        </div>

        <div class="ag-grid ag-grid-3">
          <div class="ag-card">
            <div class="ag-card-head">
              <span class="ag-card-title">逐日降水</span>
              <span class="ag-card-sub">mm / day</span>
              <span class="ag-spacer"></span>
            </div>
            <BarChart :labels="labels" :data="rows.map((d) => d.precip)" :height="190" color="#c99a62" />
          </div>

          <div class="ag-card">
            <div class="ag-card-head">
              <span class="ag-card-title">阶段汇总</span>
              <span class="ag-card-sub">{{ summaryLabel }}</span>
              <span class="ag-spacer"></span>
            </div>
            <div class="ag-stat-row" style="grid-template-columns: repeat(2, minmax(0, 1fr))">
              <div class="ag-stat">
                <div class="s-label">平均气温</div>
                <div class="s-value">{{ avgT }}<small> °C</small></div>
              </div>
              <div class="ag-stat">
                <div class="s-label">累计降水</div>
                <div class="s-value">{{ sumP }}<small> mm</small></div>
              </div>
              <div class="ag-stat">
                <div class="s-label">≥35℃ 天数</div>
                <div class="s-value">{{ hotDays }}<small> 天</small></div>
              </div>
              <div class="ag-stat">
                <div class="s-label">平均相对湿度</div>
                <div class="s-value">{{ avgRh }}<small> %</small></div>
              </div>
            </div>
            <div style="margin-top: 10px; font-size: 10.5px; color: var(--ag-faint); line-height: 1.6">
              最大日降水 {{ maxRain }} mm；温度与降水按日汇总，用于抗旱试验环境背景分析。
            </div>
          </div>
        </div>

        <div class="ag-foot-note">
          气象数据为再分析汇总{{ targetTrial ? `；试验期 ${targetTrial.startDate} → ${targetTrial.endDate}` : '' }}。
        </div>
      </template>
    </div>
  </AgriLayout>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AgriLayout from '../../components/agri/AgriLayout.vue'
import TrialContextBar from '../../components/agri/TrialContextBar.vue'
import LineChart from '../../components/agri/LineChart.vue'
import BarChart from '../../components/agri/BarChart.vue'
import {
  getTrials,
  getWeatherDaily,
  getWeatherStation,
  type Trial,
  type WeatherDaily,
  type WeatherStation,
} from '../../api/agri'
import { useAgriContext } from '../../composables/useAgriContext'

const { contextTrial } = useAgriContext()

const loading = ref(true)
const error = ref('')
const station = ref<WeatherStation | null>(null)
const rows = ref<WeatherDaily[]>([])
const month = ref('all')
const targetTrial = ref<Trial | null>(null)

const MONTH_LABELS: Record<string, string> = {
  '01': '1 月', '02': '2 月', '03': '3 月', '04': '4 月', '05': '5 月', '06': '6 月',
  '07': '7 月', '08': '8 月', '09': '9 月', '10': '10 月', '11': '11 月', '12': '12 月',
}

const months = computed(() => {
  const set = new Set(rows.value.map((d) => d.obs_date.slice(5, 7)))
  return [
    { key: 'all', label: '全季' },
    ...[...set].sort().map((m) => ({ key: m, label: MONTH_LABELS[m] || m })),
  ]
})

const filtered = computed(() =>
  month.value === 'all' ? rows.value : rows.value.filter((d) => d.obs_date.slice(5, 7) === month.value)
)
const labels = computed(() => filtered.value.map((d) => d.obs_date.slice(5)))
const tempSeries = computed(() => [
  { name: '最高温', color: '#d4a373', data: filtered.value.map((d) => d.t_max) },
  { name: '平均温', color: '#88b893', data: filtered.value.map((d) => d.t_mean), width: 2.4, area: true },
  { name: '最低温', color: '#8fa3b8', data: filtered.value.map((d) => d.t_min), dash: true },
])

const avgT = computed(() =>
  filtered.value.length
    ? (filtered.value.reduce((a, d) => a + d.t_mean, 0) / filtered.value.length).toFixed(1)
    : '—'
)
const sumP = computed(() => filtered.value.reduce((a, d) => a + d.precip, 0).toFixed(0))
const hotDays = computed(() => filtered.value.filter((d) => d.t_max >= 35).length)
const avgRh = computed(() =>
  filtered.value.length
    ? (filtered.value.reduce((a, d) => a + d.rh_mean, 0) / filtered.value.length).toFixed(0)
    : '—'
)
const maxRain = computed(() =>
  filtered.value.length ? Math.max(...filtered.value.map((d) => d.precip)).toFixed(1) : '—'
)
const summaryLabel = computed(() => {
  if (month.value !== 'all') return `2025-${month.value}`
  return contextTrial.value ? '试验期汇总' : '生长季汇总'
})

function onClearContext() {
  // 清除关联后回到默认试验期视图
  month.value = 'all'
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const trials = await getTrials()
    const ctxId = contextTrial.value?.id
    const trial =
      trials.find((t) => t.trialDbId === ctxId) ||
      trials.find((t) => t.commonCropName === 'rice') ||
      trials[0] ||
      null
    targetTrial.value = trial

    const stationRow = await getWeatherStation()
    station.value = stationRow
    if (!stationRow || !trial) {
      rows.value = []
      return
    }
    rows.value = await getWeatherDaily(stationRow.station_id, trial.startDate, trial.endDate)
  } catch (e: any) {
    error.value = e?.message || '气象数据载入失败'
  } finally {
    loading.value = false
  }
}

watch(
  () => contextTrial.value?.id,
  () => load()
)

load()
</script>
