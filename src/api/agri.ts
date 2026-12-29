import { AGRI_API_BASE } from '../config/agri'

/* ── 通用请求 ───────────────────────────────────────────── */

type Params = Record<string, string | number | boolean | undefined>

async function apiGet<T = any>(path: string, params: Params = {}): Promise<T> {
  const url = new URL(AGRI_API_BASE + path)
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') url.searchParams.set(k, String(v))
  })
  const res = await fetch(url.toString())
  if (!res.ok) {
    throw new Error(`数据服务请求失败（${res.status}）：${path}`)
  }
  return res.json() as Promise<T>
}

/** 按分页拉取全部数据（BrAPI 默认单页上限 1000）。 */
async function fetchPaged<T = any>(path: string, params: Params = {}, pageSize = 1000): Promise<T[]> {
  const first = await apiGet(path, { ...params, page: 0, pageSize })
  const rows: T[] = first?.result?.data ?? []
  const totalPages = Number(first?.metadata?.pagination?.totalPages ?? 1)
  if (!Array.isArray(rows) || totalPages <= 1) return rows
  const pages = Math.min(totalPages, 60)
  const rest = await Promise.all(
    Array.from({ length: pages - 1 }, (_, i) => apiGet(path, { ...params, page: i + 1, pageSize }))
  )
  rest.forEach((r) => rows.push(...(r?.result?.data ?? [])))
  return rows
}

/* ── 类型 ───────────────────────────────────────────────── */

export interface Trial {
  trialDbId: string
  trialName: string
  trialDescription: string
  programDbId: string
  programName: string
  commonCropName: string
  startDate: string
  endDate: string
  additionalInfo?: { cropNameCn?: string }
}

export interface Study {
  studyDbId: string
  studyName: string
  commonCropName: string
  studyDescription: string
  startDate: string
  endDate: string
  locationDbId: string
  locationName: string
  trialDbId: string
  seasons: string[]
  observationLevels: Array<{ levelName: string; levelOrder: number }>
  additionalInfo?: { studyTypeName?: string }
}

export interface Location {
  locationDbId: string
  locationName: string
  coordinates?: { geometry?: { coordinates?: [number, number] } }
  additionalInfo?: { climateZone?: string; soilType?: string; description?: string }
}

export interface ObservationUnit {
  observationUnitDbId: string
  observationUnitName: string
  observationUnitPosition?: {
    geoCoordinates?: { geometry?: { coordinates?: [number, number] } }
    blockNumber?: string
    positionCoordinateX?: string
    positionCoordinateY?: string
  }
  additionalInfo?: { areaSqm?: string }
}

export interface Observation {
  observationUnitName: string
  observationTimeStamp: string
  value: string
  additionalInfo?: { unit?: string; metadata?: string }
}

export interface WeatherDaily {
  obs_date: string
  t_max: number
  t_min: number
  t_mean: number
  rh_mean: number
  precip: number
  solar_rad: number
  wind_speed: number
  et0: number
  cloud_cover: number
}

export interface WeatherStation {
  station_id: string
  name: string
  site_id: string
  latitude: number
  longitude: number
  elevation: number
  source_type: string
}

export interface SoilAtPlot {
  plot_code: string
  lon: number
  lat: number
  value: number
  subclass_code: string
  subclass_name: string
  group_name: string
  order_name: string
  is_soil: boolean
}

export interface SoilLegendItem {
  value: number
  subclass_code: string
  subclass_name: string
  group_code: string
  group_name: string
  order_code: string
  order_name: string
  is_soil: boolean
}

export interface EcoZone {
  zone_code: string
  name: string
  climate_desc: string
  dominant_crops: string[]
}

export interface Region {
  id: string
  code: string
  name: string
  level: number
  center_lat: number
  center_lon: number
}

export interface ReferenceLayer {
  id: string
  layer_code: string
  layer_name: string
  layer_category: string
  region_name: string
  region_code: string
  source_year: number
}

export interface Germplasm {
  germplasmDbId: string
  accessionNumber: string
  germplasmName: string
  germplasmPUI: string
  defaultDisplayName: string
  commonCropName: string
  biologicalStatusOfAccessionDescription: string
  genus: string
  species: string
  instituteName: string
  donors?: Array<{ donorInstituteName?: string }>
  additionalInfo?: {
    collectingProvince?: string
    countryOfOriginName?: string
    collectingLatitude?: string
    collectingLongitude?: string
  }
}

export interface SoilPropertyMeta {
  prop_code: string
  name: string
  category: string
  unit: string
  method: string
  description: string
}

/* ── 性状定义 ───────────────────────────────────────────── */

/** 性状键来自后端 trait_code（可扩展），不再限定固定集合。 */
export type TraitKey = string

export interface TraitMeta {
  key: TraitKey
  name: string
  unit: string
  color: string
  note: string
}

export const AGRI_TRAITS: TraitMeta[] = [
  { key: 'leafRoll', name: '卷叶评分', unit: '级', color: '#88b893', note: 'RGB 模型预测' },
  { key: 'biomass', name: '总生物量', unit: 'g/plot', color: '#c99a62', note: '模型预测' },
  { key: 'agb', name: '地上生物量', unit: 'g/m²', color: '#b08bb8', note: '模型预测' },
  { key: 'density', name: '生物量密度', unit: 'kg/m³', color: '#9c7c4d', note: '模型预测' },
  { key: 'water', name: '含水量', unit: '%', color: '#6f8fb0', note: '模型预测' },
  { key: 'waterArea', name: '单位面积含水量', unit: 'g/m²', color: '#5b9aa9', note: '模型预测' },
  { key: 'waterTotal', name: '总含水量', unit: 'g', color: '#7386bd', note: '模型预测' },
]

export interface Plot {
  code: string
  unitId: string
  block: string
  gridX: number
  gridY: number
  row: number
  col: number
  lat: number
  lon: number
  areaSqm: number
  series: Record<TraitKey, Record<string, number>>
}

export interface StudyDataset {
  studyId: string
  plots: Plot[]
  dates: string[]
  observations: number
  /** 本试验实际出现的性状，按 AGRI_TRAITS 顺序，未知性状追加在后 */
  traits: TraitMeta[]
}

const studyCache = new Map<string, Promise<StudyDataset>>()

const TRAIT_KEY_BY_CODE: Record<string, TraitKey> = {
  TOTAL_BIOMASS: 'biomass',
  ABOVEGROUND_BIOMASS: 'agb',
  BIOMASS_DENSITY: 'density',
  WATER_CONTENT: 'water',
  WATER_CONTENT_PER_AREA: 'waterArea',
  TOTAL_WATER_CONTENT: 'waterTotal',
}

const DYNAMIC_TRAIT_COLORS = ['#6f8fb0', '#8f6b98', '#9c7c4d', '#5b9aa9', '#7386bd', '#a9603f']

function dynamicTraitColor(key: string) {
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 997
  return DYNAMIC_TRAIT_COLORS[h % DYNAMIC_TRAIT_COLORS.length]
}

/** 后端 column_name 形如 "Pred_总生物量/g" 或 "Pred_单位面积生物量(g/m2)"。 */
function parseColumnName(raw: string): { name: string; unit: string } {
  const text = raw.replace(/^Pred_/, '').trim()
  const paren = text.match(/^(.*?)\s*[（(]([^)）]+)[)）]\s*$/)
  if (paren) return { name: paren[1].trim(), unit: paren[2].trim() }
  const parts = text.split('/')
  if (parts.length === 2) return { name: parts[0].trim(), unit: parts[1].trim() }
  return { name: text, unit: '' }
}

const NATURE_NOTE: Record<string, string> = {
  model_predicted: '模型预测',
  measured: '实测',
  reanalysis: '再分析',
}

/** 观测 → 性状元数据；未知 trait_code 按 column_name 动态生成，不再丢弃。 */
function traitMetaOf(obs: Observation): TraitMeta | null {
  let md: any = {}
  try {
    md = JSON.parse(obs.additionalInfo?.metadata || '{}')
  } catch {
    return null
  }
  const knownKey = md.trait_code ? TRAIT_KEY_BY_CODE[md.trait_code] : undefined
  if (knownKey) return AGRI_TRAITS.find((t) => t.key === knownKey) || null
  if (!md.trait_code) {
    const isLeafRoll =
      String(md.csv_file || '').includes('drought') ||
      String(md.source_description || '').includes('卷叶')
    return isLeafRoll ? AGRI_TRAITS.find((t) => t.key === 'leafRoll') || null : null
  }
  const key = String(md.trait_code)
  const { name, unit } = parseColumnName(String(md.column_name || key))
  return {
    key,
    name,
    unit,
    color: dynamicTraitColor(key),
    note: NATURE_NOTE[String(md.data_nature || '')] || '观测',
  }
}

async function loadStudyDataset(studyId: string): Promise<StudyDataset> {
  const [units, observations] = await Promise.all([
    fetchPaged<ObservationUnit>('/brapi/v2/observationunits', { studyDbId: studyId }, 200),
    fetchPaged<Observation>('/brapi/v2/observations', { studyDbId: studyId }, 1000),
  ])

  const dateSet = new Set<string>()
  observations.forEach((o) => dateSet.add(String(o.observationTimeStamp).slice(0, 10)))
  const dates = Array.from(dateSet).sort()

  const xs = Array.from(
    new Set(units.map((u) => Number(u.observationUnitPosition?.positionCoordinateX) || 0))
  ).sort((a, b) => a - b)
  const ys = Array.from(
    new Set(units.map((u) => Number(u.observationUnitPosition?.positionCoordinateY) || 0))
  ).sort((a, b) => a - b)

  const emptySeries = (): Plot['series'] => ({})

  const plots: Plot[] = units
    .map((u) => {
      const pos = u.observationUnitPosition
      const coords = pos?.geoCoordinates?.geometry?.coordinates ?? [0, 0]
      const gx = Number(pos?.positionCoordinateX) || 0
      const gy = Number(pos?.positionCoordinateY) || 0
      return {
        code: u.observationUnitName,
        unitId: u.observationUnitDbId,
        block: String(pos?.blockNumber ?? '—'),
        gridX: gx,
        gridY: gy,
        row: Math.max(1, xs.indexOf(gx) + 1),
        col: Math.max(1, ys.indexOf(gy) + 1),
        lat: Number(coords[1]) || 0,
        lon: Number(coords[0]) || 0,
        areaSqm: Number(u.additionalInfo?.areaSqm) || 0,
        series: emptySeries(),
      }
    })
    .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }))

  const byCode = new Map(plots.map((p) => [p.code, p]))
  const traitMap = new Map<TraitKey, TraitMeta>()
  observations.forEach((o) => {
    const meta = traitMetaOf(o)
    const plot = byCode.get(o.observationUnitName)
    if (!meta || !plot) return
    const value = Number(o.value)
    if (!Number.isFinite(value)) return
    if (!plot.series[meta.key]) plot.series[meta.key] = {}
    plot.series[meta.key][String(o.observationTimeStamp).slice(0, 10)] = value
    traitMap.set(meta.key, meta)
  })

  const traitOrder = new Map(AGRI_TRAITS.map((t, i) => [t.key, i]))
  const traits = [...traitMap.values()].sort(
    (a, b) => (traitOrder.get(a.key) ?? 99) - (traitOrder.get(b.key) ?? 99)
  )

  return { studyId, plots, dates, observations: observations.length, traits }
}

/** 试验观测数据集（小区、观测日期、性状序列），按试验缓存。 */
export function getStudyDataset(studyId: string): Promise<StudyDataset> {
  let task = studyCache.get(studyId)
  if (!task) {
    task = loadStudyDataset(studyId)
    studyCache.set(studyId, task)
    task.catch(() => studyCache.delete(studyId))
  }
  return task
}

/* ── BrAPI 查询 ─────────────────────────────────────────── */

export const getTrials = () => fetchPaged<Trial>('/brapi/v2/trials', {}, 100)
export const getStudies = () => fetchPaged<Study>('/brapi/v2/studies', {}, 100)
export const getLocations = () => fetchPaged<Location>('/brapi/v2/locations', {}, 100)

export async function getPlotCount(studyId: string): Promise<number> {
  const res = await apiGet('/brapi/v2/observationunits', { studyDbId: studyId, pageSize: 1 })
  return Number(res?.metadata?.pagination?.totalCount ?? 0)
}

export async function getObservationCount(studyId: string): Promise<number> {
  const res = await apiGet('/brapi/v2/observations', { studyDbId: studyId, pageSize: 1 })
  return Number(res?.metadata?.pagination?.totalCount ?? 0)
}

export const getSoilAtPlots = (studyId: string) =>
  fetchPaged<SoilAtPlot>('/api/v1/agri/soil/type-at-plots', { studyDbId: studyId }, 200)

export const getSoilLegend = () => fetchPaged<SoilLegendItem>('/api/v1/agri/soil/type-legend', {}, 300)

export const getSoilPropertyCatalog = async (): Promise<SoilPropertyMeta[]> => {
  const res = await apiGet('/api/v1/agri/soil/property-catalog', { pageSize: 100 })
  return res?.result?.data ?? []
}

/* ── 气象 ───────────────────────────────────────────────── */

export async function getWeatherStation(): Promise<WeatherStation | null> {
  const res = await apiGet('/api/v1/agri/weather/stations', { pageSize: 10 })
  return res?.result?.data?.[0] ?? null
}

export function getWeatherDaily(stationId: string, dateFrom: string, dateTo: string) {
  return fetchPaged<WeatherDaily>(
    `/api/v1/agri/weather/stations/${stationId}/daily`,
    { dateFrom, dateTo },
    400
  )
}

/* ── 地理 ───────────────────────────────────────────────── */

export const getEcoZones = () => fetchPaged<EcoZone>('/api/v1/agri/geo/eco-zones', {}, 100)

export const getRegions = (level?: number) =>
  fetchPaged<Region>('/api/v1/agri/geo/regions', { level, includeGeometry: false }, 500)

export const getReferenceLayers = () =>
  fetchPaged<ReferenceLayer>('/api/v1/agri/geo/reference-layers', {}, 100)

export async function getRegionCount(): Promise<number> {
  const res = await apiGet('/api/v1/agri/geo/regions', { pageSize: 1 })
  return Number(res?.metadata?.pagination?.totalCount ?? 0)
}

/* ── 无人机影像 STAC 元数据 ─────────────────────────────── */

export interface StacItem {
  id: string
  collection: string
  datetime_from: string
  datetime_to?: string
  min_lon: number
  min_lat: number
  max_lon: number
  max_lat: number
  properties?: Record<string, unknown>
}

/**
 * 拉取某 collection 在日期区间内的 STAC items（网关只读接口）。
 * 注意：STAC 仅提供元数据与 bbox，影像实体走独立的 COG 只读代理（见 riceImagery）。
 */
export function getStacItems(
  collection: string,
  dateFrom?: string,
  dateTo?: string
): Promise<StacItem[]> {
  return fetchPaged<StacItem>(
    '/api/v1/agri/stac/items',
    { collection, dateFrom, dateTo },
    1000
  )
}

export async function getReferenceLayerCount(): Promise<number> {
  const res = await apiGet('/api/v1/agri/geo/reference-layers', { pageSize: 1 })
  return Number(res?.metadata?.pagination?.totalCount ?? 0)
}

export async function locateRegion(lat: number, lon: number): Promise<Region[]> {
  const res = await apiGet('/api/v1/agri/geo/regions/locate', { lat, lon })
  return res?.result?.chain ?? []
}

/* ── 种质 ───────────────────────────────────────────────── */

export interface GermplasmPage {
  rows: Germplasm[]
  total: number
  page: number
  pageSize: number
}

export async function getGermplasmPage(opts: {
  crop?: string
  name?: string
  accession?: string
  page?: number
  pageSize?: number
}): Promise<GermplasmPage> {
  const pageSize = opts.pageSize ?? 50
  const page = opts.page ?? 0
  const res = await apiGet('/brapi/v2/germplasm', {
    commonCropName: opts.crop,
    germplasmName: opts.name,
    accessionNumber: opts.accession,
    page,
    pageSize,
  })
  return {
    rows: res?.result?.data ?? [],
    total: Number(res?.metadata?.pagination?.totalCount ?? 0),
    page: Number(res?.metadata?.pagination?.currentPage ?? page),
    pageSize,
  }
}

export async function getGermplasmTotal(crop?: string): Promise<number> {
  const res = await apiGet('/brapi/v2/germplasm', { commonCropName: crop, pageSize: 1 })
  return Number(res?.metadata?.pagination?.totalCount ?? 0)
}
