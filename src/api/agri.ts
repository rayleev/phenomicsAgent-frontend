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

export type TraitKey =
  | 'leafRoll'
  | 'biomass'
  | 'agb'
  | 'density'
  | 'water'
  | 'waterArea'
  | 'waterTotal'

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
}

const studyCache = new Map<string, Promise<StudyDataset>>()

function traitKeyOf(obs: Observation): TraitKey | null {
  let md: any = {}
  try {
    md = JSON.parse(obs.additionalInfo?.metadata || '{}')
  } catch {
    return null
  }
  switch (md.trait_code) {
    case 'TOTAL_BIOMASS':
      return 'biomass'
    case 'ABOVEGROUND_BIOMASS':
      return 'agb'
    case 'BIOMASS_DENSITY':
      return 'density'
    case 'WATER_CONTENT':
      return 'water'
    case 'WATER_CONTENT_PER_AREA':
      return 'waterArea'
    case 'TOTAL_WATER_CONTENT':
      return 'waterTotal'
    default:
      break
  }
  if (!md.trait_code && String(md.csv_file || '').includes('drought')) return 'leafRoll'
  if (!md.trait_code && String(md.source_description || '').includes('卷叶')) return 'leafRoll'
  return null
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

  const emptySeries = (): Plot['series'] => ({
    leafRoll: {},
    biomass: {},
    agb: {},
    density: {},
    water: {},
    waterArea: {},
    waterTotal: {},
  })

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
  observations.forEach((o) => {
    const key = traitKeyOf(o)
    const plot = byCode.get(o.observationUnitName)
    if (!key || !plot) return
    const value = Number(o.value)
    if (!Number.isFinite(value)) return
    plot.series[key][String(o.observationTimeStamp).slice(0, 10)] = value
  })

  return { studyId, plots, dates, observations: observations.length }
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
