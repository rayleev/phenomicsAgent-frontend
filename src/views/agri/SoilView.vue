<template>
  <AgriLayout title="土壤数据">
    <div class="ag-page">
      <div class="ag-hero">
        <div>
          <h1>土壤数据</h1>
          <p>全国土壤分类体系与试验小区土壤类型；分类按土纲、土属、亚类逐级展开。</p>
        </div>
      </div>

      <TrialContextBar
        :trial="contextTrial"
        :extra="contextTrial ? `本试验土壤：${contextNote}` : ''"
        @clear="onClearContext"
      />

      <div v-if="error" class="ag-error">{{ error }}</div>
      <div v-if="loading" class="ag-loading">正在载入土壤数据…</div>

      <template v-else>
        <div class="ag-stat-row">
          <div class="ag-stat">
            <div class="s-label">试验小区</div>
            <div class="s-value">{{ rows.length }}<small> 个</small></div>
          </div>
          <div class="ag-stat">
            <div class="s-label">覆盖土纲</div>
            <div class="s-value">{{ orderCount }}<small> 类</small></div>
          </div>
          <div class="ag-stat">
            <div class="s-label">覆盖亚类</div>
            <div class="s-value">{{ subclassCount }}<small> 类</small></div>
          </div>
          <div class="ag-stat">
            <div class="s-label">属性指标</div>
            <div class="s-value">{{ properties.length }}<small> 项</small></div>
          </div>
        </div>

        <div class="ag-split" style="grid-template-columns: 250px minmax(0, 1fr)">
          <div class="ag-card" style="padding: 14px">
            <div class="ag-card-head" style="margin-bottom: 8px">
              <span class="ag-card-title" style="font-size: 13px">土壤分类</span>
              <span class="ag-spacer"></span>
            </div>
            <div class="ag-soil-tree">
              <div
                class="ag-soil-order"
                :class="{ active: activeOrder === 'all' }"
                @click="activeOrder = 'all'"
              >
                <span>全部土纲</span><span class="cnt">{{ rows.length }}</span>
              </div>
              <template v-for="o in orders" :key="o.name">
                <div
                  class="ag-soil-order"
                  :class="{ active: activeOrder === o.name }"
                  @click="activeOrder = o.name"
                >
                  <span>{{ o.name }}</span><span class="cnt">{{ o.count }}</span>
                </div>
                <div v-if="activeOrder === o.name" class="ag-soil-groups">
                  <span v-for="g in o.groups" :key="g" class="ag-chip">{{ g }}</span>
                </div>
              </template>
            </div>
            <div style="margin-top: 12px; font-size: 10px; color: var(--ag-faint); line-height: 1.6">
              全国土壤分类共 {{ legendTotal }} 个亚类；点击土纲筛选右侧小区。
            </div>
          </div>

          <div class="ag-card">
            <div class="ag-card-head">
              <span class="ag-card-title">试验小区土壤类型</span>
              <span class="ag-card-sub">{{ filteredRows.length }} 条</span>
              <span class="ag-spacer"></span>
              <span v-if="!hasClassified" class="ag-tag earth">暂无土壤分类</span>
            </div>
            <div v-if="filteredRows.length" class="ag-table-wrap" style="max-height: 388px">
              <table class="ag-data">
                <thead>
                  <tr><th>小区</th><th>坐标</th><th>亚类</th><th>土属</th><th>土纲</th><th>采样</th></tr>
                </thead>
                <tbody>
                  <tr v-for="r in filteredRows" :key="r.plot_code">
                    <td class="ag-mono"><b>{{ r.plot_code }}</b></td>
                    <td class="ag-num">{{ r.lat?.toFixed(5) }}, {{ r.lon?.toFixed(5) }}</td>
                    <td>{{ r.subclass_name || '—' }}</td>
                    <td>{{ r.group_name || '—' }}</td>
                    <td>{{ r.order_name || '—' }}</td>
                    <td>
                      <span v-if="r.is_soil" class="ag-tag celadon">是</span>
                      <span v-else class="ag-muted">—</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-else class="ag-empty">
              <div class="e-ico">🧱</div>
              <h4>暂无小区土壤数据</h4>
              <p>该试验尚未关联土壤采样类型，待采样数据接入后展示。</p>
            </div>
          </div>
        </div>

        <div class="ag-grid ag-grid-3">
          <div class="ag-card">
            <div class="ag-card-head">
              <span class="ag-card-title">试验小区土壤构成</span>
              <span class="ag-card-sub">{{ classifiedRows.length }} 个已分类小区</span>
              <span class="ag-spacer"></span>
            </div>
            <DonutChart
              v-if="composition.length"
              :items="composition"
              :center-value="classifiedRows.length"
              center-label="小区"
            />
            <div v-else class="ag-muted" style="font-size: 12px">暂无土壤分类统计</div>
            <div style="margin-top: 12px; font-size: 10.5px; color: var(--ag-faint); line-height: 1.6">
              {{ contextNote }}
            </div>
          </div>

          <div class="ag-card">
            <div class="ag-card-head">
              <span class="ag-card-title">土壤属性指标</span>
              <span class="ag-card-sub">fertility · 空间插值</span>
              <span class="ag-spacer"></span>
            </div>
            <div class="ag-table-wrap" style="max-height: 230px">
              <table class="ag-data">
                <thead>
                  <tr><th>指标</th><th>编码</th><th>单位</th><th>方法</th></tr>
                </thead>
                <tbody>
                  <tr v-for="p in properties" :key="p.prop_code">
                    <td><b>{{ p.name }}</b></td>
                    <td class="ag-mono">{{ p.prop_code }}</td>
                    <td class="ag-num">{{ p.unit }}</td>
                    <td>{{ p.method }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="ag-foot-note">
          土壤分类采用全国土壤普查分类体系；小区类型由采样点与全国土壤图叠加得到。
        </div>
      </template>
    </div>
  </AgriLayout>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AgriLayout from '../../components/agri/AgriLayout.vue'
import TrialContextBar from '../../components/agri/TrialContextBar.vue'
import DonutChart from '../../components/agri/DonutChart.vue'
import {
  getSoilAtPlots,
  getSoilLegend,
  getSoilPropertyCatalog,
  getStudies,
  type SoilAtPlot,
  type SoilPropertyMeta,
} from '../../api/agri'
import { useAgriContext } from '../../composables/useAgriContext'

const { contextTrial } = useAgriContext()

const loading = ref(true)
const error = ref('')
const rows = ref<SoilAtPlot[]>([])
const properties = ref<SoilPropertyMeta[]>([])
const legendTotal = ref(0)
const activeOrder = ref('all')
const studyName = ref('')

const hasClassified = computed(() => rows.value.some((r) => !!r.order_name))
const classifiedRows = computed(() => rows.value.filter((r) => !!r.order_name))

const orders = computed(() => {
  const map = new Map<string, { name: string; count: number; groups: Set<string> }>()
  classifiedRows.value.forEach((r) => {
    const item = map.get(r.order_name) || { name: r.order_name, count: 0, groups: new Set<string>() }
    item.count += 1
    if (r.group_name) item.groups.add(r.group_name)
    map.set(r.order_name, item)
  })
  return [...map.values()]
    .map((o) => ({ name: o.name, count: o.count, groups: [...o.groups] }))
    .sort((a, b) => b.count - a.count)
})
const orderCount = computed(() => orders.value.length)
const subclassCount = computed(
  () => new Set(classifiedRows.value.map((r) => r.subclass_name).filter(Boolean)).size
)

const filteredRows = computed(() =>
  activeOrder.value === 'all'
    ? rows.value
    : rows.value.filter((r) => r.order_name === activeOrder.value)
)

const composition = computed(() => {
  const counts = new Map<string, number>()
  classifiedRows.value.forEach((r) => {
    counts.set(r.subclass_name, (counts.get(r.subclass_name) || 0) + 1)
  })
  const total = classifiedRows.value.length || 1
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, n]) => ({ name, pct: (n / total) * 100 }))
})
const compositionText = computed(() =>
  composition.value
    .map((c) => `${c.name} ${Math.round((c.pct / 100) * classifiedRows.value.length)} 个小区`)
    .join(' · ')
)
const contextNote = computed(() => {
  if (contextTrial.value) {
    return compositionText.value || '该试验暂无土壤分类采样数据'
  }
  return compositionText.value
    ? `${studyName.value}：${compositionText.value}`
    : `${studyName.value}：暂无土壤分类采样数据`
})

function onClearContext() {
  activeOrder.value = 'all'
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const studies = await getStudies()
    const ctxId = contextTrial.value?.id
    const study =
      studies.find((s) => s.studyDbId === ctxId) ||
      studies.find((s) => s.commonCropName === 'rice') ||
      studies[0] ||
      null
    studyName.value = study?.studyName || '试验'
    activeOrder.value = 'all'
    if (!study) {
      rows.value = []
      return
    }
    const [plotRows, legend, props] = await Promise.all([
      getSoilAtPlots(study.studyDbId),
      getSoilLegend(),
      getSoilPropertyCatalog(),
    ])
    rows.value = plotRows
    legendTotal.value = legend.length
    properties.value = props
  } catch (e: any) {
    error.value = e?.message || '土壤数据载入失败'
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
