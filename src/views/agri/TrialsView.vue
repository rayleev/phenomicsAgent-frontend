<template>
  <AgriLayout title="试验管理">
    <div class="ag-page">
      <div class="ag-hero">
        <div>
          <h1>试验管理</h1>
          <p>按名称、编号或地点检索试验；点击列表项展开简介与元数据，再进入工作台查看影像、小区与时间轴。</p>
        </div>
        <div class="ag-hero-actions">
          <div class="ag-search">
            <input v-model="query" placeholder="搜索试验名称 / 编号 / 地点" />
          </div>
        </div>
      </div>

      <div v-if="error" class="ag-error">{{ error }}</div>
      <div v-if="loading" class="ag-loading">正在载入试验信息…</div>

      <div v-else class="ag-card">
        <div class="ag-card-head">
          <div class="ag-tabs">
            <button
              v-for="f in filters"
              :key="f.key"
              class="ag-tab"
              :class="{ active: filter === f.key }"
              @click="filter = f.key"
            >
              {{ f.label }}
            </button>
          </div>
          <span class="ag-spacer"></span>
          <span class="ag-card-sub"><b>{{ filtered.length }}</b> / {{ trials.length }} 个试验</span>
        </div>

        <div v-if="!filtered.length" class="ag-empty" style="padding: 30px 16px">
          <div class="e-ico">🔍</div>
          <h4>没有匹配的试验</h4>
          <p>试试更换关键词，或切换到「全部」状态。</p>
        </div>

        <div v-else class="ag-trial-list">
          <div
            v-for="t in filtered"
            :key="t.trialDbId"
            class="ag-trial-card"
            :class="{ expanded: openId === t.trialDbId }"
          >
            <div class="ag-trial-card-head" @click="toggle(t.trialDbId)">
              <div class="ag-tc-main">
                <div class="ag-tc-title">{{ t.trialName }}</div>
                <div class="ag-t-meta">
                  <span class="ag-tag" :style="cropStyle(t.commonCropName)">
                    {{ cropMeta(t.commonCropName).cn }}
                  </span>
                  <span class="ag-mono">{{ t.startDate }} → {{ t.endDate }}</span>
                  <span class="ag-status" :class="statusOf(t.trialDbId).type">
                    {{ statusOf(t.trialDbId).text }}
                  </span>
                  <span class="ag-tag">{{ fmtNum(plotCounts[t.trialDbId] || 0) }} 小区</span>
                </div>
              </div>
              <span class="ag-tc-toggle">
                {{ openId === t.trialDbId ? '收起 −' : '展开 +' }}
              </span>
            </div>

            <div v-if="openId === t.trialDbId" class="ag-trial-body">
              <div class="ag-detail-desc">{{ t.trialDescription }}</div>
              <div class="ag-meta-grid">
                <div class="ag-meta-cell">
                  <div class="m-label">试验编号</div>
                  <div class="m-value ag-mono">{{ t.trialDbId.slice(0, 8) }}</div>
                </div>
                <div class="ag-meta-cell">
                  <div class="m-label">试验地点</div>
                  <div class="m-value">{{ studyMap[t.trialDbId]?.locationName || '—' }}</div>
                </div>
                <div class="ag-meta-cell">
                  <div class="m-label">起止日期</div>
                  <div class="m-value ag-mono">{{ t.startDate }} → {{ t.endDate }}</div>
                </div>
                <div class="ag-meta-cell">
                  <div class="m-label">季节 / 项目</div>
                  <div class="m-value">
                    {{ (studyMap[t.trialDbId]?.seasons || []).join(', ') || '—' }}
                  </div>
                </div>
                <div class="ag-meta-cell">
                  <div class="m-label">观测层级</div>
                  <div class="m-value">
                    {{ levelText(t.trialDbId) }}
                  </div>
                </div>
                <div class="ag-meta-cell">
                  <div class="m-label">观测单元</div>
                  <div class="m-value">{{ fmtNum(plotCounts[t.trialDbId] || 0) }} 个</div>
                </div>
                <div class="ag-meta-cell">
                  <div class="m-label">观测记录</div>
                  <div class="m-value">
                    {{ obsCounts[t.trialDbId] ? fmtNum(obsCounts[t.trialDbId]) + ' 条' : '—' }}
                  </div>
                </div>
                <div class="ag-meta-cell">
                  <div class="m-label">数据状态</div>
                  <div class="m-value">{{ statusOf(t.trialDbId).text }}</div>
                </div>
              </div>
              <div class="ag-trial-actions">
                <button
                  v-if="(obsCounts[t.trialDbId] || 0) > 0"
                  class="ag-btn primary sm"
                  @click.stop="enterWorkspace(t.trialDbId)"
                >
                  进入试验工作台 →
                </button>
                <span v-else class="ag-tag earth">观测数据待接入</span>
                <span class="ag-card-sub">
                  工作台内含影像叠加、小区档案、指标时间轴与关联数据入口
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="ag-foot-note">
        卷叶评分为 RGB 模型预测，生物量 / 含水量为基于历史实测训练的模型预测；2025 年无人工实测标签。
      </div>
    </div>

    <AgentAssistant context="试验管理" :services="AGRI_AGENT_SERVICES" />
  </AgriLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AgriLayout from '../../components/agri/AgriLayout.vue'
import AgentAssistant from '../../components/agri/AgentAssistant.vue'
import { AGRI_AGENT_SERVICES } from '../../config/agri'
import {
  getObservationCount,
  getPlotCount,
  getStudies,
  getTrials,
  type Study,
  type Trial,
} from '../../api/agri'
import { cropMeta, fmtNum } from './agriUtils'

const route = useRoute()
const router = useRouter()

const loading = ref(true)
const error = ref('')
const trials = ref<Trial[]>([])
const studies = ref<Study[]>([])
const plotCounts = ref<Record<string, number>>({})
const obsCounts = ref<Record<string, number>>({})
const query = ref('')
const filter = ref<'all' | 'done' | 'pending'>('all')
const openId = ref<string | null>(null)

const filters = [
  { key: 'all', label: '全部' },
  { key: 'done', label: '观测完成' },
  { key: 'pending', label: '待接入' },
] as const

const studyMap = computed<Record<string, Study>>(() =>
  Object.fromEntries(studies.value.map((s) => [s.trialDbId, s]))
)

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  return trials.value.filter((t) => {
    const status = statusOf(t.trialDbId).type === 'done' ? 'done' : 'pending'
    const study = studyMap.value[t.trialDbId]
    const hit =
      !q ||
      `${t.trialName} ${t.trialDbId.slice(0, 8)} ${study?.locationName || ''} ${t.trialDescription}`
        .toLowerCase()
        .includes(q)
    return hit && (filter.value === 'all' || filter.value === status)
  })
})

function cropStyle(crop: string) {
  const meta = cropMeta(crop)
  return { background: meta.bg, color: meta.color }
}

function statusOf(trialId: string) {
  return (obsCounts.value[trialId] || 0) > 0
    ? { text: '观测完成', type: 'done' }
    : { text: '观测数据待接入', type: 'pending' }
}

function levelText(trialId: string) {
  const levels = studyMap.value[trialId]?.observationLevels || []
  return levels.length ? levels.map((l) => l.levelName).join(' › ') : '—'
}

function toggle(id: string) {
  openId.value = openId.value === id ? null : id
}

function enterWorkspace(id: string) {
  router.push(`/agri/trials/${id}`)
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [trialRows, studyRows] = await Promise.all([getTrials(), getStudies()])
    trials.value = trialRows
    studies.value = studyRows
    const [plotPairs, obsPairs] = await Promise.all([
      Promise.all(studyRows.map(async (s) => [s.studyDbId, await getPlotCount(s.studyDbId)] as const)),
      Promise.all(studyRows.map(async (s) => [s.studyDbId, await getObservationCount(s.studyDbId)] as const)),
    ])
    plotCounts.value = Object.fromEntries(plotPairs)
    obsCounts.value = Object.fromEntries(obsPairs)

    const wanted = typeof route.query.open === 'string' ? route.query.open : ''
    if (wanted && trials.value.some((t) => t.trialDbId === wanted)) {
      openId.value = wanted
    } else {
      openId.value = trials.value[0]?.trialDbId ?? null
    }
  } catch (e: any) {
    error.value = e?.message || '数据载入失败'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>
