<template>
  <AgriLayout title="种质资源">
    <div class="ag-page">
      <div class="ag-hero">
        <div>
          <h1>种质资源</h1>
          <p>国家级作物种质资源库检索；名称与编号为精确匹配，需输入完整值。</p>
        </div>
        <div class="ag-hero-actions">
          <div class="ag-search" style="min-width: 200px">
            <input v-model="nameInput" placeholder="种质名称（精确）" @keyup.enter="applySearch" />
          </div>
          <div class="ag-search" style="min-width: 200px">
            <input v-model="accessionInput" placeholder="种质编号（精确）" @keyup.enter="applySearch" />
          </div>
          <button class="ag-btn primary" @click="applySearch">查询</button>
          <button class="ag-btn" @click="resetSearch">重置</button>
        </div>
      </div>

      <TrialContextBar
        :trial="contextTrial"
        :extra="contextTrial ? `已按试验作物（${cropMeta(contextTrial.crop).cn}）筛选` : ''"
        @clear="onClearContext"
      />

      <div v-if="error" class="ag-error">{{ error }}</div>
      <div v-if="totalsError" class="ag-error">{{ totalsError }}</div>

      <div class="ag-stat-row">
        <div class="ag-stat">
          <div class="s-label">当前结果</div>
          <div class="s-value">{{ fmtNum(total) }}<small> 份</small></div>
        </div>
        <div class="ag-stat">
          <div class="s-label">水稻</div>
          <div class="s-value">{{ cropTotals.rice ? fmtNum(cropTotals.rice) : '—' }}<small> 份</small></div>
        </div>
        <div class="ag-stat">
          <div class="s-label">大豆</div>
          <div class="s-value">{{ cropTotals.soy ? fmtNum(cropTotals.soy) : '—' }}<small> 份</small></div>
        </div>
        <div class="ag-stat">
          <div class="s-label">玉米</div>
          <div class="s-value">{{ cropTotals.maize ? fmtNum(cropTotals.maize) : '—' }}<small> 份</small></div>
        </div>
      </div>

      <div class="ag-card">
        <div class="ag-card-head">
          <div v-if="!contextTrial" class="ag-tabs">
            <button
              v-for="c in cropOptions"
              :key="c.key"
              class="ag-tab"
              :class="{ active: crop === c.key }"
              @click="selectCrop(c.key)"
            >
              {{ c.label }}
              <span class="ag-muted" style="font-size: 10px">
                {{ cropTotals[c.key] ? fmtNum(cropTotals[c.key]) : '' }}
              </span>
            </button>
          </div>
          <template v-else>
            <span class="ag-tag celadon">{{ cropMeta(contextTrial.crop).cn }} · 试验作物</span>
          </template>
          <span class="ag-spacer"></span>
          <span class="ag-card-sub">精确匹配 · 第 {{ page + 1 }} 页</span>
        </div>

        <div v-if="loading" class="ag-loading">正在检索种质资源…</div>

        <template v-else>
          <div class="ag-table-wrap" style="max-height: 480px">
            <table class="ag-data">
              <thead>
                <tr>
                  <th>编号</th><th>名称</th><th>作物</th><th>类型</th><th>来源机构</th><th>原产地</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="g in rows"
                  :key="g.germplasmDbId"
                  class="clickable"
                  :class="{ selected: selected?.germplasmDbId === g.germplasmDbId }"
                  @click="selected = g"
                >
                  <td class="ag-mono">{{ g.accessionNumber }}</td>
                  <td><b>{{ g.germplasmName }}</b></td>
                  <td>
                    <span class="ag-tag" :style="cropStyle(g.commonCropName)">
                      {{ cropMeta(g.commonCropName).cn }}
                    </span>
                  </td>
                  <td>{{ g.biologicalStatusOfAccessionDescription || '—' }}</td>
                  <td>{{ g.instituteName || '—' }}</td>
                  <td>{{ g.additionalInfo?.collectingProvince || g.additionalInfo?.countryOfOriginName || '—' }}</td>
                </tr>
                <tr v-if="!rows.length">
                  <td colspan="6">
                    <div class="ag-empty" style="border: none; background: transparent">
                      <div class="e-ico">🌾</div>
                      <h4>没有匹配的种质资源</h4>
                      <p>名称与编号为精确匹配，请检查输入是否完整。</p>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="ag-pager">
            <span>共 {{ fmtNum(total) }} 条</span>
            <button class="ag-btn sm" :disabled="page <= 0 || loading" @click="goPage(-1)">上一页</button>
            <span class="ag-mono">{{ page + 1 }} / {{ totalPages }}</span>
            <button class="ag-btn sm" :disabled="page + 1 >= totalPages || loading" @click="goPage(1)">
              下一页
            </button>
          </div>

          <div v-if="selected" class="ag-drawer" style="margin-top: 14px">
            <div class="ag-ins-head">
              <div>
                <h4>{{ selected.germplasmName }}</h4>
                <div class="d-sub">{{ selected.accessionNumber }} · {{ selected.germplasmPUI }}</div>
              </div>
              <button class="ag-btn sm" @click="selected = null">关闭</button>
            </div>
            <dl class="ag-kv" style="margin-top: 12px">
              <dt>作物</dt><dd>{{ cropMeta(selected.commonCropName).cn }}</dd>
              <dt>种属</dt><dd>{{ selected.genus }} {{ selected.species }}</dd>
              <dt>类型</dt><dd>{{ selected.biologicalStatusOfAccessionDescription || '—' }}</dd>
              <dt>来源机构</dt><dd>{{ selected.instituteName || '—' }}</dd>
              <dt>原产地</dt>
              <dd>
                {{ selected.additionalInfo?.countryOfOriginName || '—' }}
                <template v-if="selected.additionalInfo?.collectingProvince">
                  · {{ selected.additionalInfo.collectingProvince }}
                </template>
              </dd>
              <dt>采集坐标</dt>
              <dd class="ag-mono">
                {{ selected.additionalInfo?.collectingLatitude || '—' }},
                {{ selected.additionalInfo?.collectingLongitude || '—' }}
              </dd>
              <dt>供体机构</dt>
              <dd>{{ selected.donors?.[0]?.donorInstituteName || '—' }}</dd>
            </dl>
          </div>
        </template>
      </div>

      <div class="ag-foot-note">
        种质资源与试验小区尚未建立品种关联，当前按作物维度展示库内资源。
      </div>
    </div>
  </AgriLayout>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AgriLayout from '../../components/agri/AgriLayout.vue'
import TrialContextBar from '../../components/agri/TrialContextBar.vue'
import { getGermplasmPage, getGermplasmTotal, type Germplasm } from '../../api/agri'
import { useAgriContext } from '../../composables/useAgriContext'
import { cropMeta, fmtNum } from './agriUtils'

const { contextTrial } = useAgriContext()

const PAGE_SIZE = 50
const cropOptions = [
  { key: '', label: '全部作物' },
  { key: 'rice', label: '水稻' },
  { key: 'soy', label: '大豆' },
  { key: 'maize', label: '玉米' },
  { key: 'wheat', label: '小麦' },
]

const loading = ref(true)
const error = ref('')
const totalsError = ref('')
const rows = ref<Germplasm[]>([])
const total = ref(0)
const page = ref(0)
const crop = ref('')
const nameInput = ref('')
const accessionInput = ref('')
const appliedName = ref('')
const appliedAccession = ref('')
const selected = ref<Germplasm | null>(null)
const cropTotals = ref<Record<string, number>>({})

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))

function cropStyle(c: string) {
  const meta = cropMeta(c)
  return { background: meta.bg, color: meta.color }
}

function selectCrop(key: string) {
  crop.value = key
  page.value = 0
  load()
}

function applySearch() {
  appliedName.value = nameInput.value.trim()
  appliedAccession.value = accessionInput.value.trim()
  page.value = 0
  load()
}

function resetSearch() {
  nameInput.value = ''
  accessionInput.value = ''
  appliedName.value = ''
  appliedAccession.value = ''
  page.value = 0
  load()
}

function goPage(delta: number) {
  page.value = Math.max(0, page.value + delta)
  load()
}

function onClearContext() {
  crop.value = ''
  page.value = 0
}

async function load() {
  loading.value = true
  error.value = ''
  selected.value = null
  try {
    const res = await getGermplasmPage({
      crop: crop.value || undefined,
      name: appliedName.value || undefined,
      accession: appliedAccession.value || undefined,
      page: page.value,
      pageSize: PAGE_SIZE,
    })
    rows.value = res.rows
    total.value = res.total
  } catch (e: any) {
    error.value = e?.message || '种质资源检索失败'
  } finally {
    loading.value = false
  }
}

async function loadTotals() {
  const keys = cropOptions.filter((c) => c.key).map((c) => c.key)
  const values = await Promise.all(keys.map((k) => getGermplasmTotal(k)))
  const map: Record<string, number> = {}
  keys.forEach((k, i) => {
    map[k] = values[i]
  })
  cropTotals.value = map
}

function initCrop() {
  crop.value = contextTrial.value?.crop || ''
  page.value = 0
}

watch(
  () => contextTrial.value?.id,
  () => {
    initCrop()
    load()
  }
)

initCrop()
loadTotals().catch((e) => {
  totalsError.value = e?.message || '种质总量统计载入失败'
})
load()
</script>
