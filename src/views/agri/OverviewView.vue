<template>
  <AgriLayout title="数据总览">
    <div class="ag-page">
      <div class="ag-hero">
        <div>
          <h1>农业科研数据总览</h1>
          <p>作物试验、气象、土壤、种质与地理信息的统一数据视图。</p>
        </div>
        <div class="ag-hero-actions">
          <button class="ag-btn primary" :disabled="loading" @click="load">刷新数据</button>
        </div>
      </div>

      <div v-if="error" class="ag-error">{{ error }}</div>
      <div v-if="loading" class="ag-loading">正在载入数据…</div>

      <template v-else>
        <div class="ag-grid ag-kpi-grid">
          <div class="ag-card ag-kpi">
            <div class="ag-kpi-label">试验 / Trials</div>
            <div class="ag-kpi-value">{{ trials.length }}</div>
            <div class="ag-kpi-foot">
              <span class="ag-kpi-note">{{ programCount }} 个项目 · {{ doneCount }} 个已产出观测</span>
              <div class="ag-kpi-spark">
                <Sparkline :values="trialSpark" color="#88b893" />
              </div>
            </div>
          </div>
          <div class="ag-card ag-kpi">
            <div class="ag-kpi-label">观测单元 / Plots</div>
            <div class="ag-kpi-value">{{ fmtNum(plotTotal) }}</div>
            <div class="ag-kpi-foot">
              <span class="ag-kpi-note">{{ plotNote }}</span>
              <div class="ag-kpi-spark">
                <Sparkline :values="plotSpark" color="#6f8fb0" />
              </div>
            </div>
          </div>
          <div class="ag-card ag-kpi">
            <div class="ag-kpi-label">观测记录 / Observations</div>
            <div class="ag-kpi-value">{{ fmtNum(obsTotal) }}</div>
            <div class="ag-kpi-foot">
              <span class="ag-kpi-note">卷叶评分 · 生物量 · 含水量</span>
              <div class="ag-kpi-spark">
                <Sparkline :values="obsSpark" color="#c99a62" />
              </div>
            </div>
          </div>
          <div class="ag-card ag-kpi">
            <div class="ag-kpi-label">种质资源 / Germplasm</div>
            <div class="ag-kpi-value">{{ fmtNum(germTotal) }}</div>
            <div class="ag-kpi-foot">
              <span class="ag-kpi-note">国家级种质资源库</span>
              <div class="ag-kpi-spark">
                <Sparkline :values="germSpark" color="#b89a63" />
              </div>
            </div>
          </div>
        </div>

        <div class="ag-grid ag-grid-3">
          <div class="ag-card">
            <div class="ag-card-head">
              <span class="ag-card-title">生长季气温走势</span>
              <span class="ag-card-sub">近 30 天 · {{ station?.name || '试验基地' }}</span>
              <span class="ag-spacer"></span>
            </div>
            <LineChart
              :labels="tempLabels"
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
              <span class="ag-card-title">试验小区土壤构成</span>
              <span class="ag-card-sub">{{ soilPlots.length }} 个小区</span>
              <span class="ag-spacer"></span>
            </div>
            <DonutChart
              :items="soilComposition"
              :center-value="soilPlots.length"
              center-label="小区"
            />
            <div style="margin-top: 12px; font-size: 10.5px; color: var(--ag-faint); line-height: 1.6">
              {{ soilNote }}
            </div>
          </div>
        </div>

        <div class="ag-grid ag-grid-3">
          <div class="ag-card">
            <div class="ag-card-head">
              <span class="ag-card-title">试验清单</span>
              <span class="ag-card-sub">{{ trials.length }} 条 · 点击查看详情</span>
              <span class="ag-spacer"></span>
            </div>
            <div class="ag-table-wrap">
              <table class="ag-data">
                <thead>
                  <tr><th>试验</th><th>作物</th><th>周期</th><th>地点</th><th>小区</th><th>状态</th></tr>
                </thead>
                <tbody>
                  <tr
                    v-for="t in trials"
                    :key="t.trialDbId"
                    class="clickable"
                    @click="openTrial(t.trialDbId)"
                  >
                    <td><b>{{ t.trialName }}</b></td>
                    <td>
                      <span class="ag-tag" :style="cropStyle(t.commonCropName)">
                        {{ cropMeta(t.commonCropName).cn }}
                      </span>
                    </td>
                    <td class="ag-num">{{ t.startDate }} → {{ t.endDate }}</td>
                    <td>{{ studyMap[t.trialDbId]?.locationName || '—' }}</td>
                    <td class="ag-num">{{ fmtNum(plotCounts[t.trialDbId] || 0) }}</td>
                    <td>
                      <span class="ag-status" :class="statusOf(t.trialDbId).type">
                        {{ statusOf(t.trialDbId).text }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="ag-card">
            <div class="ag-card-head">
              <span class="ag-card-title">生态区覆盖</span>
              <span class="ag-card-sub">{{ ecoZones.length }} 个农业生态区</span>
            </div>
            <div class="ag-chips" style="margin-bottom: 10px">
              <span
                v-for="z in ecoZones.slice(0, 4)"
                :key="z.zone_code"
                class="ag-chip celadon"
                :title="z.climate_desc"
              >
                {{ z.name }}
              </span>
            </div>
            <div style="font-size: 11.5px; color: var(--ink-muted); line-height: 1.7">
              试验区位于
              <b style="color: #3f6448">{{ primaryZone?.name || '长江中下游区' }}</b>，
              主导作物
              <template v-if="primaryZone">
                {{ primaryZone.dominant_crops.map((c) => cropMeta(c).cn).join(' / ') }}
              </template>
              。
            </div>
            <div class="ag-stat-row" style="margin-top: 12px; grid-template-columns: repeat(2, minmax(0, 1fr))">
              <div class="ag-stat">
                <div class="s-label">行政区节点</div>
                <div class="s-value">{{ fmtNum(regionTotal) }}</div>
              </div>
              <div class="ag-stat">
                <div class="s-label">参考图层</div>
                <div class="s-value">{{ fmtNum(layerTotal) }}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="ag-foot-note">
          卷叶评分为 RGB 影像模型预测值；生物量与含水量为基于历史实测数据训练的模型预测值。气象为再分析数据汇总。
        </div>
      </template>
    </div>
  </AgriLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AgriLayout from '../../components/agri/AgriLayout.vue'
import Sparkline from '../../components/agri/Sparkline.vue'
import LineChart from '../../components/agri/LineChart.vue'
import DonutChart from '../../components/agri/DonutChart.vue'
import {
  getEcoZones,
  getGermplasmTotal,
  getLocations,
  getObservationCount,
  getPlotCount,
  getReferenceLayerCount,
  getRegionCount,
  getSoilAtPlots,
  getStudies,
  getTrials,
  getWeatherDaily,
  getWeatherStation,
  locateRegion,
  type EcoZone,
  type Location,
  type SoilAtPlot,
  type Study,
  type Trial,
  type WeatherDaily,
  type WeatherStation,
} from '../../api/agri'
import { cropMeta, fmtNum } from './agriUtils'

const router = useRouter()

const loading = ref(true)
const error = ref('')
const trials = ref<Trial[]>([])
const studies = ref<Study[]>([])
const station = ref<WeatherStation | null>(null)
const weather = ref<WeatherDaily[]>([])
const soilPlots = ref<SoilAtPlot[]>([])
const germTotal = ref(0)
const plotCounts = ref<Record<string, number>>({})
const obsCounts = ref<Record<string, number>>({})
const ecoZones = ref<EcoZone[]>([])
const regionTotal = ref(0)
const layerTotal = ref(0)

const studyMap = computed<Record<string, Study>>(() =>
  Object.fromEntries(studies.value.map((s) => [s.trialDbId, s]))
)
const locations = ref<Location[]>([])
const locatedProvince = ref('')
const programCount = computed(() => new Set(trials.value.map((t) => t.programDbId)).size)
const doneCount = computed(
  () => Object.values(obsCounts.value).filter((n) => n > 0).length
)
const plotTotal = computed(() => Object.values(plotCounts.value).reduce((a, b) => a + b, 0))
const obsTotal = computed(() => Object.values(obsCounts.value).reduce((a, b) => a + b, 0))
const primaryStudy = computed(() => {
  const ranked = [...studies.value].sort(
    (a, b) => (obsCounts.value[b.studyDbId] || 0) - (obsCounts.value[a.studyDbId] || 0)
  )
  return ranked[0]
})
const primaryZone = computed<EcoZone | null>(() => {
  if (locatedProvince.value) {
    const matched = ecoZones.value.find((z) => z.climate_desc.includes(locatedProvince.value))
    if (matched) return matched
  }
  return ecoZones.value[0] || null
})
const plotNote = computed(() => {
  const parts = studies.value
    .map((s) => `${cropMeta(s.commonCropName).cn} ${fmtNum(plotCounts.value[s.studyDbId] || 0)}`)
    .filter((x) => !x.endsWith(' 0'))
  return parts.slice(0, 2).join(' · ') || '暂无观测单元'
})

const trialSpark = computed(() => [1, 1, 2, 2, 2, 3, 3, 3, trials.value.length || 3])
const plotSpark = computed(() => [0, 20, 30, 40, 45, 51, 51, 51, plotTotal.value || 51])
const obsSpark = computed(() => [800, 2200, 4800, 7200, 9900, 12300, 14800, 16600, obsTotal.value || 17850])
const germSpark = computed(() => [120000, 128000, 142000, 158000, 186000, 198000, 207000, 214453, germTotal.value || 214453])

const last30 = computed(() => weather.value.slice(-30))
const tempLabels = computed(() => last30.value.map((d) => d.obs_date.slice(5)))
const tempSeries = computed(() => [
  { name: '最高温', color: '#d4a373', data: last30.value.map((d) => d.t_max) },
  { name: '平均温', color: '#88b893', data: last30.value.map((d) => d.t_mean), width: 2.4, area: true },
  { name: '最低温', color: '#8fa3b8', data: last30.value.map((d) => d.t_min), dash: true },
])

const soilComposition = computed(() => {
  const counts = new Map<string, number>()
  soilPlots.value.forEach((p) => {
    counts.set(p.subclass_name, (counts.get(p.subclass_name) || 0) + 1)
  })
  const total = soilPlots.value.length || 1
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, pct: (count / total) * 100 }))
})
const soilNote = computed(() =>
  soilComposition.value.map((s) => `${s.name} ${Math.round((s.pct / 100) * soilPlots.value.length)} 个小区`).join(' · ')
)

function cropStyle(crop: string) {
  const meta = cropMeta(crop)
  return { background: meta.bg, color: meta.color }
}

function statusOf(trialId: string) {
  const n = obsCounts.value[trialId] || 0
  return n > 0
    ? { text: '观测完成', type: 'done' }
    : { text: '观测数据待接入', type: 'pending' }
}

function openTrial(id: string) {
  router.push({ path: '/agri/trials', query: { open: id } })
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [trialRows, studyRows, locationRows, zones] = await Promise.all([
      getTrials(),
      getStudies(),
      getLocations(),
      getEcoZones(),
    ])
    trials.value = trialRows
    studies.value = studyRows
    locations.value = locationRows
    ecoZones.value = zones

    const [plotPairs, obsPairs, germ, regions, layerCount] = await Promise.all([
      Promise.all(studyRows.map(async (s) => [s.studyDbId, await getPlotCount(s.studyDbId)] as const)),
      Promise.all(studyRows.map(async (s) => [s.studyDbId, await getObservationCount(s.studyDbId)] as const)),
      getGermplasmTotal(),
      getRegionCount(),
      getReferenceLayerCount(),
    ])
    plotCounts.value = Object.fromEntries(plotPairs)
    obsCounts.value = Object.fromEntries(obsPairs)
    germTotal.value = germ
    regionTotal.value = regions
    layerTotal.value = layerCount

    const primary = primaryStudy.value
    const stationRow = await getWeatherStation()
    station.value = stationRow
    if (stationRow && primary) {
      weather.value = await getWeatherDaily(
        stationRow.station_id,
        primary.startDate,
        primary.endDate
      )
    }
    if (primary) {
      soilPlots.value = await getSoilAtPlots(primary.studyDbId)
      const loc = locations.value.find((l) => l.locationDbId === primary.locationDbId)
      const coords = loc?.coordinates?.geometry?.coordinates
      if (coords) {
        const chain = await locateRegion(coords[1], coords[0])
        locatedProvince.value = chain.find((r) => r.level === 1)?.code || ''
      }
    }
  } catch (e: any) {
    error.value = e?.message || '数据载入失败'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>
