<template>
  <AgriLayout title="地理与影像">
    <div class="ag-page">
      <div class="ag-hero">
        <div>
          <h1>地理与影像</h1>
          <p>农业生态区划、省级行政区归属与作物种植区划参考图层，支撑试验位置解释。</p>
        </div>
      </div>

      <TrialContextBar
        :trial="contextTrial"
        :extra="contextTrial ? `试验位置：${contextTrial.location}` : ''"
        @clear="onClearContext"
      />

      <div v-if="error" class="ag-error">{{ error }}</div>
      <div v-if="loading" class="ag-loading">正在载入地理数据…</div>

      <template v-else>
        <div class="ag-stat-row">
          <div class="ag-stat">
            <div class="s-label">农业生态区</div>
            <div class="s-value">{{ ecoZones.length }}<small> 个</small></div>
          </div>
          <div class="ag-stat">
            <div class="s-label">省级行政区</div>
            <div class="s-value">{{ regions.length }}<small> 个</small></div>
          </div>
          <div class="ag-stat">
            <div class="s-label">参考图层</div>
            <div class="s-value">{{ layerTotal }}<small> 条</small></div>
          </div>
          <div class="ag-stat">
            <div class="s-label">区划图层</div>
            <div class="s-value">{{ layerNames.length }}<small> 类</small></div>
          </div>
        </div>

        <div class="ag-grid ag-grid-3">
          <div class="ag-card">
            <div class="ag-card-head">
              <span class="ag-card-title">行政区位示意</span>
              <span class="ag-card-sub">省级中心点 · 非精确边界</span>
              <span class="ag-spacer"></span>
            </div>
            <svg class="ag-chart" viewBox="0 0 900 540" role="img" aria-label="省级行政区中心点示意">
              <rect x="0" y="0" width="900" height="540" fill="#fbf8f0" rx="8" />
              <g>
                <line
                  v-for="i in 6"
                  :key="`gy${i}`"
                  x1="30"
                  :y1="30 + i * 70"
                  x2="870"
                  :y2="30 + i * 70"
                  stroke="#ece4d4"
                  stroke-width="1"
                />
                <line
                  v-for="i in 6"
                  :key="`gx${i}`"
                  :x1="30 + i * 140"
                  y1="30"
                  :x2="30 + i * 140"
                  y2="510"
                  stroke="#ece4d4"
                  stroke-width="1"
                />
              </g>
              <g v-for="r in regionPoints" :key="r.code">
                <circle
                  :cx="r.x"
                  :cy="r.y"
                  :r="r.highlight ? 7 : 4"
                  :fill="r.highlight ? '#3f6448' : '#b5c9a8'"
                  :stroke="r.highlight ? '#1a1a2e' : 'rgba(255,255,255,.6)'"
                  :stroke-width="r.highlight ? 1.6 : 0.8"
                >
                  <title>{{ r.name }}</title>
                </circle>
                <text
                  v-if="r.highlight"
                  :x="r.x + 11"
                  :y="r.y + 4"
                  font-size="12"
                  font-weight="700"
                  fill="#2f5d3a"
                >
                  {{ r.name }}
                </text>
              </g>
              <text x="40" y="520" font-size="9.5" fill="#9a958b" font-family="monospace">
                点位按省级行政中心经纬度示意，不表示行政边界
              </text>
            </svg>
          </div>

          <div class="ag-card">
            <div class="ag-card-head">
              <span class="ag-card-title">{{ contextTrial ? '试验行政区归属' : '生态区提示' }}</span>
              <span class="ag-spacer"></span>
            </div>
            <template v-if="contextTrial">
              <div class="ag-tag celadon" style="margin-bottom: 10px">{{ contextTrial.location }}</div>
              <dl class="ag-kv">
                <dt>行政链路</dt>
                <dd>
                  <template v-if="chain.length">
                    {{ chain.map((c) => c.name).join(' › ') }}
                  </template>
                  <template v-else>—</template>
                </dd>
                <dt>经纬度</dt>
                <dd class="ag-mono">{{ contextTrial.lat || '—' }}, {{ contextTrial.lon || '—' }}</dd>
                <dt>生态区</dt>
                <dd>{{ primaryZone?.name || '—' }}</dd>
                <dt>主导作物</dt>
                <dd>
                  {{ primaryZone ? primaryZone.dominant_crops.map((c) => cropMeta(c).cn).join(' / ') : '—' }}
                </dd>
              </dl>
            </template>
            <template v-else>
              <div style="font-size: 11.5px; color: var(--ink-muted); line-height: 1.75">
                当前未关联试验。从试验工作台进入「地理与影像」，可查看该试验所在地的
                省 / 市 / 区县归属与所属农业生态区。
              </div>
              <div class="ag-chips" style="margin-top: 12px">
                <span v-for="z in ecoZones.slice(0, 4)" :key="z.zone_code" class="ag-chip celadon">
                  {{ z.name }}
                </span>
              </div>
            </template>
            <div v-if="primaryZone" style="margin-top: 14px; font-size: 10.5px; color: var(--ag-faint); line-height: 1.65">
              {{ primaryZone.climate_desc }}
            </div>
          </div>
        </div>

        <div class="ag-card">
          <div class="ag-card-head">
            <span class="ag-card-title">农业生态区</span>
            <span class="ag-card-sub">{{ ecoZones.length }} 个区划</span>
            <span class="ag-spacer"></span>
          </div>
          <div class="ag-zone-grid">
            <div
              v-for="z in ecoZones"
              :key="z.zone_code"
              class="ag-zone-card"
              :style="z.zone_code === primaryZone?.zone_code ? { borderColor: 'var(--celadon)', boxShadow: 'var(--shadow)' } : {}"
            >
              <span class="ag-zone-code">{{ z.zone_code }}</span>
              <div class="ag-zone-name">{{ z.name }}</div>
              <div class="ag-zone-desc">{{ z.climate_desc }}</div>
              <div class="ag-zone-crops">
                <span v-for="c in z.dominant_crops" :key="c" class="ag-tag celadon">
                  {{ cropMeta(c).cn }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div class="ag-card">
          <div class="ag-card-head">
            <span class="ag-card-title">作物种植区划参考图层</span>
            <span class="ag-card-sub">{{ filteredLayers.length }} / {{ layers.length }} 条</span>
            <span class="ag-spacer"></span>
            <div class="ag-tabs">
              <button
                class="ag-tab"
                :class="{ active: layerFilter === '' }"
                @click="layerFilter = ''"
              >
                全部
              </button>
              <button
                v-for="n in layerNames"
                :key="n"
                class="ag-tab"
                :class="{ active: layerFilter === n }"
                @click="layerFilter = n"
              >
                {{ n }}
              </button>
            </div>
          </div>
          <div class="ag-table-wrap" style="max-height: 360px">
            <table class="ag-data">
              <thead>
                <tr><th>图层</th><th>区划名称</th><th>区划代码</th><th>年份</th></tr>
              </thead>
              <tbody>
                <tr v-for="l in filteredLayers" :key="l.id">
                  <td><b>{{ l.layer_name }}</b></td>
                  <td>{{ l.region_name }}</td>
                  <td class="ag-mono">{{ l.region_code }}</td>
                  <td class="ag-num">{{ l.source_year }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="ag-foot-note">
          生态区与行政区归属由经纬度定位得到；种植区划图层来自历史农业区划成果。
        </div>
      </template>
    </div>
  </AgriLayout>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AgriLayout from '../../components/agri/AgriLayout.vue'
import TrialContextBar from '../../components/agri/TrialContextBar.vue'
import {
  getEcoZones,
  getReferenceLayers,
  getRegions,
  locateRegion,
  type EcoZone,
  type ReferenceLayer,
  type Region,
} from '../../api/agri'
import { useAgriContext } from '../../composables/useAgriContext'
import { cropMeta } from './agriUtils'

const { contextTrial } = useAgriContext()

const loading = ref(true)
const error = ref('')
const ecoZones = ref<EcoZone[]>([])
const regions = ref<Region[]>([])
const layers = ref<ReferenceLayer[]>([])
const chain = ref<Region[]>([])
const layerFilter = ref('')

const layerTotal = computed(() => layers.value.length)
const layerNames = computed(() => [...new Set(layers.value.map((l) => l.layer_name))])
const filteredLayers = computed(() =>
  layerFilter.value ? layers.value.filter((l) => l.layer_name === layerFilter.value) : layers.value
)

const primaryZone = computed<EcoZone | null>(() => {
  const level1 = chain.value.find((r) => r.level === 1)
  const matched = level1
    ? ecoZones.value.find((z) => z.climate_desc.includes(level1.code))
    : null
  return matched || ecoZones.value.find((z) => z.zone_code === 'MLRY') || ecoZones.value[0] || null
})

const regionPoints = computed(() => {
  const level1 = chain.value.find((r) => r.level === 1)
  const toX = (lon: number) => 34 + ((lon - 73) / (135 - 73)) * 832
  const toY = (lat: number) => 30 + ((54 - lat) / (54 - 18)) * 480
  return regions.value.map((r) => ({
    code: r.code,
    name: r.name,
    x: toX(r.center_lon),
    y: toY(r.center_lat),
    highlight: !!level1 && r.code === level1.code,
  }))
})

function onClearContext() {
  chain.value = []
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [zones, provinceRows, layerRows] = await Promise.all([
      getEcoZones(),
      getRegions(1),
      getReferenceLayers(),
    ])
    ecoZones.value = zones
    regions.value = provinceRows
    layers.value = layerRows
    if (contextTrial.value) {
      chain.value = await locateRegion(contextTrial.value.lat, contextTrial.value.lon)
    } else {
      chain.value = []
    }
  } catch (e: any) {
    error.value = e?.message || '地理数据载入失败'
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
