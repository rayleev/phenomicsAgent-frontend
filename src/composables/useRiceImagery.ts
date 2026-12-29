import { ref } from 'vue'
import { getStacItems, type StacItem } from '../api/agri'

/**
 * 2025 水稻抗旱试验无人机真彩色影像接入。
 *
 * 数据链路：网关 STAC 仅提供 item 元数据与 bbox；影像实体存放在 Silo S3 的
 * tiled Deflate COG 中（主图 + overview）。OpenLayers GeoTIFF 源通过同源
 * `/rice-cog/cog/...` 地址按视野和缩放级别发起 Range 请求，直接使用 COG 分块与金字塔。
 * 生产环境应由 nginx/后端提供鉴权回流或短期预签名地址；长期 S3 密钥不能进入浏览器。
 */

export const RICE_STAC_COLLECTION = 'rs-rice-2025'
/** 需求约定：只接入 2025-07-14（含）之后的影像 */
export const RICE_DATE_FROM = '2025-07-14'
export const RICE_DATE_TO = '2025-09-08'

const COG_BASE = (import.meta.env.VITE_RICE_COG_BASE as string | undefined) || '/rice-cog/cog'

interface RiceImageIndex {
  /** date(YYYY-MM-DD) -> plotCode(P01) -> rgb item */
  byDate: Map<string, Map<string, StacItem>>
  dates: string[]
}

const indexCache = new Map<string, Promise<RiceImageIndex>>()

/** 从 item id（rs-rice-2025-rgb_20250714_P01.tif，类型前可能是 - 或 _）解析类型 / 日期 / 小区。 */
function parseItemId(id: string): { kind: 'rgb' | 'ms'; date: string; plot: string } | null {
  const m = id.match(/[-_](rgb|ms)_(\d{8})_(P\d+)\.tif$/i)
  if (!m) return null
  const [, kind, ymd, plot] = m
  return {
    kind: kind.toLowerCase() as 'rgb' | 'ms',
    date: `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`,
    plot: plot.toUpperCase(),
  }
}

/** 单个小区当日原始 COG 地址，供 OpenLayers GeoTIFF source 按 Range 读取。 */
export function cogUrl(date: string, plotCode: string): string {
  const ymd = date.replace(/-/g, '')
  const plot = plotCode.toUpperCase()
  return `${COG_BASE}/rgb/${ymd}/${plot}.tif`
}

function buildIndex(studyId: string): Promise<RiceImageIndex> {
  const cached = indexCache.get(studyId)
  if (cached) return cached

  const task = (async (): Promise<RiceImageIndex> => {
    const items = await getStacItems(RICE_STAC_COLLECTION, RICE_DATE_FROM, RICE_DATE_TO)
    const byDate = new Map<string, Map<string, StacItem>>()
    for (const item of items) {
      const meta = parseItemId(item.id)
      // 只接真彩色；STAC 日期过滤在网关侧已生效，这里再做一次边界兜底
      if (!meta || meta.kind !== 'rgb') continue
      if (meta.date < RICE_DATE_FROM || meta.date > RICE_DATE_TO) continue
      let day = byDate.get(meta.date)
      if (!day) {
        day = new Map()
        byDate.set(meta.date, day)
      }
      day.set(meta.plot, item)
    }
    return { byDate, dates: [...byDate.keys()].sort() }
  })()

  indexCache.set(studyId, task)
  task.catch(() => indexCache.delete(studyId))
  return task
}

/**
 * 工作台影像目录 composable。
 * COG 由 RiceCogMap 经 OpenLayers 直接请求，这里只负责 STAC 目录、日期可用性与旧计数兼容。
 */
export function useRiceImagery(studyId: () => string) {
  const availableDates = ref<string[]>([])
  const activeDate = ref('')
  const serviceError = ref('')
  const loadedCount = ref(0)
  const failedCount = ref(0)
  const currentKey = ref('')
  const reported = new Set<string>()

  let index: RiceImageIndex | null = null

  async function init() {
    const id = studyId()
    if (!id) return
    try {
      index = await buildIndex(id)
      availableDates.value = index.dates
      serviceError.value = ''
    } catch (e: any) {
      serviceError.value = e?.message || '影像目录加载失败'
    }
  }

  function stacItemOf(date: string, code: string): StacItem | undefined {
    return index?.byDate.get(date)?.get(code.toUpperCase())
  }

  function hasDate(date: string): boolean {
    return !!index?.byDate.has(date)
  }

  function plotsOfDate(date: string): string[] {
    const day = index?.byDate.get(date)
    return day ? [...day.keys()] : []
  }

  /** 切换日期时重置计数（模板 image 会随 key 重建并重新触发 load/error）。 */
  function beginDate(date: string) {
    // 无论是否同一日期都重置：图层可能因指标切换/响应式重算而整体重建
    activeDate.value = date
    loadedCount.value = 0
    failedCount.value = 0
    currentKey.value = date
    reported.clear()
  }

  /** key 一般为 `${date}|${plot}`；同一 key 只统计一次终态 */
  function reportLoad(key?: string) {
    if (key && reported.has(key)) return
    if (key) reported.add(key)
    loadedCount.value += 1
  }
  function reportError(key?: string) {
    if (key && reported.has(key)) return
    if (key) reported.add(key)
    failedCount.value += 1
  }

  return {
    availableDates,
    activeDate,
    serviceError,
    loadedCount,
    failedCount,
    currentKey,
    init,
    hasDate,
    stacItemOf,
    plotsOfDate,
    beginDate,
    reportLoad,
    reportError,
  }
}
