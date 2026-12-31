<template>
  <div ref="mapEl" class="rice-cog-map"></div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Map from 'ol/Map'
import View from 'ol/View'
import ScaleLine from 'ol/control/ScaleLine'
import GeoTIFFSource from 'ol/source/GeoTIFF'
import WebGLTileLayer from 'ol/layer/WebGLTile'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import Feature from 'ol/Feature'
import Polygon from 'ol/geom/Polygon'
import Style from 'ol/style/Style'
import Fill from 'ol/style/Fill'
import Stroke from 'ol/style/Stroke'
import Text from 'ol/style/Text'
import { cogUrl, type StacItem } from '../../composables/useRiceImagery'

export interface RiceCogPlot {
  code: string
  labelCode: string
  areaText: string
  block: string
  item?: StacItem
  lon: number
  lat: number
  fill: string
  selected: boolean
  showLabel: boolean
  compact: boolean
  widthM: number
  heightM: number
  layerValueText?: string
}

const props = withDefaults(defineProps<{
  plots: RiceCogPlot[]
  date: string
  imageryEnabled: boolean
  imageryAvailable: boolean
  layerDimmed: boolean
  showLabels?: boolean
  showArea?: boolean
  showLayerValues?: boolean
}>(), {
  showLabels: true,
  showArea: true,
  showLayerValues: false,
})

const emit = defineEmits<{
  select: [code: string]
  status: [payload: { text: string; ready: number; failed: number; total: number }]
  ready: [controller: { zoomIn: () => void; zoomOut: () => void; reset: () => void }]
}>()

const mapEl = ref<HTMLDivElement | null>(null)

/*
 * COG 自带 ModelTiepoint/ModelPixelScale（WGS84 经纬度），但缺 GeoKey，
 * 因此显式告诉 OL 使用 EPSG:4326。矢量小区同样直接使用经纬度，避免再引入
 * 局部投影和运行时仿射改写。视图旋转 90°，沿用工作台“北朝右”的显示口径。
 */
const referenceCoords = props.plots.flatMap((p) => {
  if (p.item) {
    return [
      [p.item.min_lon, p.item.min_lat],
      [p.item.max_lon, p.item.max_lat],
    ] as Array<[number, number]>
  }
  return [[p.lon, p.lat] as [number, number]]
})
const minLon = referenceCoords.length ? Math.min(...referenceCoords.map(([lon]) => lon)) : 0
const maxLon = referenceCoords.length ? Math.max(...referenceCoords.map(([lon]) => lon)) : 1
const minLat = referenceCoords.length ? Math.min(...referenceCoords.map(([, lat]) => lat)) : 0
const maxLat = referenceCoords.length ? Math.max(...referenceCoords.map(([, lat]) => lat)) : 1
// COG 带 ModelTiepoint + ModelPixelScale，实际声明为 WGS84 经纬度影像；
// 缺少 GeoKey 时 OL 无法自行识别，因此显式指定 EPSG:4326。
const projection = 'EPSG:4326'

/**
 * 自定义 loader 仅负责让 OL/geotiff.js 的 Range 请求走同源代理，
 * 避免把 Silo 长期凭据或 CORS 依赖暴露给浏览器。
 */
async function cogLoader(url: string, headers: HeadersInit | undefined, signal: AbortSignal | undefined) {
  return fetch(url, { headers, signal })
}

let map: Map | null = null
let vectorSource: VectorSource | null = null
let vectorLayer: VectorLayer<VectorSource> | null = null
let imageLayers: Array<{ layer: WebGLTileLayer; source: GeoTIFFSource; plot: RiceCogPlot }> = []
let fitFrame = 0
let statusTimer: ReturnType<typeof setTimeout> | null = null
let statusState = { ready: 0, failed: 0, total: 0 }

function hexToRgba(hex: string, alpha: number): string {
  const value = hex.replace('#', '')
  if (value.length !== 6) return hex
  const r = Number.parseInt(value.slice(0, 2), 16)
  const g = Number.parseInt(value.slice(2, 4), 16)
  const b = Number.parseInt(value.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function isDarkHex(hex: string): boolean {
  const value = hex.replace('#', '')
  if (value.length !== 6) return false
  const channels = [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16) / 255)
  const linear = channels.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2] < 0.34
}

function plotStyle(feature: Feature): Style {
  const plot = feature.get('plot') as RiceCogPlot
  const selected = !!plot.selected
  // 专题模式需要让顺序色带承担读图作用；RGB 模式则保留更多无人机纹理。
  const fillAlpha = props.layerDimmed
    ? (props.imageryEnabled ? 0.78 : 0.86)
    : props.imageryEnabled ? 0.2 : 0.32
  const showText = props.showLabels && plot.showLabel
  const zoom = map?.getView().getZoom() ?? 0
  const hasLayerValue = props.showLayerValues && !!plot.layerValueText
  // 全览 42 个密集小小区时只保留编号；选中或放大到地块级再显示面积，
  // 避免所有面积文本同时压盖。
  const showCompactArea = props.showArea && plot.compact && (plot.selected || zoom >= 22)
  const showFullArea = props.showArea && !plot.compact
  const compactArea = plot.areaText.replace(/[()]/g, '')
  const lines = [plot.labelCode]
  if (hasLayerValue) lines.push(plot.layerValueText!)
  if (showFullArea && plot.areaText) lines.push(plot.areaText)
  if (showCompactArea && plot.areaText) lines.push(compactArea)
  const label = lines.join('\n')
  const isDenseValue = hasLayerValue && plot.compact
  const useLightText = isDarkHex(plot.fill)
  return new Style({
    fill: new Fill({ color: hexToRgba(plot.fill, fillAlpha) }),
    stroke: new Stroke({
      color: selected ? '#172033' : 'rgba(255,255,255,0.92)',
      width: selected ? 2.6 : 1.05,
    }),
    text: showText ? new Text({
      text: label,
      font: isDenseValue
        ? '700 9px ui-monospace, SFMono-Regular, Menlo, monospace'
        : plot.compact
          ? '700 10px ui-monospace, SFMono-Regular, Menlo, monospace'
          : '700 9px ui-monospace, SFMono-Regular, Menlo, monospace',
      fill: new Fill({ color: useLightText ? '#ffffff' : '#102033' }),
      stroke: new Stroke({
        color: useLightText ? 'rgba(7,18,34,0.62)' : 'rgba(255,255,255,0.96)',
        width: 3.4,
      }),
      overflow: true,
      textAlign: 'center',
    }) : undefined,
  })
}

function buildVectorLayer() {
  vectorSource = new VectorSource()
  vectorLayer = new VectorLayer({
    source: vectorSource,
    style: (feature) => plotStyle(feature as Feature),
    updateWhileAnimating: true,
    updateWhileInteracting: true,
    zIndex: 10,
  })
  map?.addLayer(vectorLayer)
  refreshFeatures()
}

/**
 * 以观测单元中心点 + 网格 pitch 生成米制制图边界。
 * 这是缺少权威 shapefile 前的近似小区矩形，不替代测绘矢量边界。
 */
function plotRing(plot: RiceCogPlot): Array<[number, number]> {
  const metersPerLonDegree = 111320 * Math.cos((plot.lat * Math.PI) / 180)
  const halfLon = plot.widthM / 2 / metersPerLonDegree
  const halfLat = plot.heightM / 2 / 110540
  return [
    [plot.lon - halfLon, plot.lat + halfLat],
    [plot.lon + halfLon, plot.lat + halfLat],
    [plot.lon + halfLon, plot.lat - halfLat],
    [plot.lon - halfLon, plot.lat - halfLat],
    [plot.lon - halfLon, plot.lat + halfLat],
  ]
}

function refreshFeatures() {
  if (!vectorSource) return
  vectorSource.clear(true)
  for (const plot of props.plots) {
    const feature = new Feature({ geometry: new Polygon([plotRing(plot)]), plot })
    feature.setId(plot.code)
    vectorSource.addFeature(feature)
  }
  vectorSource.changed()
}

function emitStatus(text: string) {
  emit('status', { text, ...statusState })
}

function scheduleStatus(text: string) {
  if (statusTimer) clearTimeout(statusTimer)
  statusTimer = setTimeout(() => emitStatus(text), 80)
}

function reportSourceState() {
  const { ready, failed, total } = statusState
  if (failed > 0) {
    scheduleStatus(`${total - failed}/${total} 景可读取 · ${failed} 景失败`)
  } else if (ready < total) {
    scheduleStatus(`COG 高清影像加载中 ${ready}/${total}…`)
  } else {
    scheduleStatus('')
  }
}

function clearImagery() {
  for (const entry of imageLayers) {
    map?.removeLayer(entry.layer)
    entry.layer.dispose()
  }
  imageLayers = []
}

function rebuildImagery() {
  clearImagery()
  statusState = { ready: 0, failed: 0, total: 0 }
  if (!props.imageryEnabled || !props.imageryAvailable || !props.date) {
    emitStatus('')
    return
  }

  const plots = props.plots.filter((p) => p.item)
  statusState.total = plots.length
  if (!plots.length) {
    emitStatus('')
    return
  }

  for (const plot of plots) {
    const ring = plotRing(plot)
    const lons = ring.map(([lon]) => lon)
    const lats = ring.map(([, lat]) => lat)
    const clipExtent: [number, number, number, number] = [
      Math.min(...lons),
      Math.min(...lats),
      Math.max(...lons),
      Math.max(...lats),
    ]
    const source = new GeoTIFFSource({
      sources: [{
        url: cogUrl(props.date, plot.code),
        loader: cogLoader,
        nodata: 0,
      }],
      convertToRGB: true,
      interpolate: true,
      transition: 0,
      projection,
      wrapX: false,
    })
    const layer = new WebGLTileLayer({
      source,
      opacity: props.layerDimmed ? 0.56 : 0.96,
      zIndex: 1,
      extent: clipExtent,
    })

    source.on('change', () => {
      const state = source.getState()
      if (state === 'ready') {
        if (statusState.ready < statusState.total) {
          statusState.ready += 1
          reportSourceState()
        }
      } else if (state === 'error') {
        statusState.failed += 1
        const err = source.getError()
        console.warn('[RiceCogMap] COG source failed', plot.code, props.date, err)
        reportSourceState()
      }
    })

    imageLayers.push({ layer, source, plot })
    map?.addLayer(layer)
  }
  emitStatus(`COG 高清影像加载中 0/${plots.length}…`)
}

const fitTimers: number[] = []
let userTookOverView = false

function fitToPlots() {
  if (!map || !vectorSource || userTookOverView) return
  cancelAnimationFrame(fitFrame)
  fitFrame = requestAnimationFrame(() => {
    if (!map || !vectorSource || userTookOverView) return
    map.updateSize()
    // OpenLayers 的 fit 会自动考虑 view.rotation=π/2，直接给完整 extent，
    // 不要再按视口比例手工扩边，否则会和旋转补偿叠加、把默认视野拉得过远。
    const extent = vectorSource.getExtent()
    const size = map.getSize()
    if (!extent || !Number.isFinite(extent[0])) return
    if (!size || size[0] < 10 || size[1] < 10) return
    map.getView().fit(extent, {
      // 上/右/下/左：左侧给地块编号与比例尺留少量空间，尽量填满视口。
      padding: [14, 16, 16, 20],
      duration: 0,
      maxZoom: 23,
    })
  })
}

/** 首屏布局/字体/面板展开可能晚于 onMounted，尺寸稳定后再校正几次视野。 */
function scheduleInitialFit() {
  fitToPlots()
  for (const delay of [60, 220, 500]) {
    fitTimers.push(window.setTimeout(() => fitToPlots(), delay))
  }
}

function zoomBy(factor: number) {
  const view = map?.getView()
  if (!view) return
  const zoom = view.getZoom() ?? 18
  view.animate({ zoom: zoom + Math.log2(factor), duration: 160 })
}

let resizeObserver: ResizeObserver | null = null

onMounted(async () => {
  await nextTick()
  if (!mapEl.value) return
  map = new Map({
    target: mapEl.value,
    controls: [new ScaleLine({
      units: 'metric',
      minWidth: 72,
      className: 'rice-cog-scale',
    })],
    view: new View({
      projection,
      center: [(minLon + maxLon) / 2, (minLat + maxLat) / 2],
      zoom: 17,
      minZoom: 15,
      maxZoom: 25,
      rotation: Math.PI / 2,
    }),
  })
  buildVectorLayer()
  map.updateSize()
  rebuildImagery()
  scheduleInitialFit()
  setTimeout(() => {
    map?.updateSize()
    fitToPlots()
  }, 0)
  resizeObserver = new ResizeObserver(() => {
    map?.updateSize()
    fitToPlots()
  })
  resizeObserver.observe(mapEl.value)

  // 用户一旦主动缩放/平移，就不再用自动 fit 覆盖其视野；重置按钮会解除。
  map.on('pointerdrag', () => { userTookOverView = true })
  map.getViewport().addEventListener('wheel', () => { userTookOverView = true }, { passive: true })
  map.getViewport().addEventListener('touchmove', () => { userTookOverView = true }, { passive: true })
  map.on('click', (event) => {
    const feature = map?.forEachFeatureAtPixel(event.pixel, (f) => f)
    const code = feature?.get('plot')?.code
    if (code) emit('select', code)
  })
  map.on('moveend', () => vectorSource?.changed())
  map.getViewport().addEventListener('contextmenu', preventContextMenu)
  emit('ready', {
    zoomIn: () => { userTookOverView = true; zoomBy(1.4) },
    zoomOut: () => { userTookOverView = true; zoomBy(1 / 1.4) },
    reset: () => { userTookOverView = false; fitToPlots() },
  })
})

function preventContextMenu(e: Event) {
  e.preventDefault()
}

watch(() => props.plots, () => {
  refreshFeatures()
  fitToPlots()
})

watch(
  () => [props.date, props.imageryEnabled, props.imageryAvailable],
  () => rebuildImagery()
)

watch(
  () => [
    props.layerDimmed,
    props.showLabels,
    props.showArea,
    props.showLayerValues,
    props.plots.map((p) => `${p.code}:${p.selected}:${p.fill}:${p.showLabel}:${p.compact}:${p.widthM}:${p.heightM}:${p.layerValueText || ''}`).join('|'),
  ],
  () => {
    refreshFeatures()
    for (const entry of imageLayers) entry.layer.setOpacity(props.layerDimmed ? 0.56 : 0.96)
  }
)

onBeforeUnmount(() => {
  if (statusTimer) clearTimeout(statusTimer)
  fitTimers.forEach((id) => clearTimeout(id))
  resizeObserver?.disconnect()
  cancelAnimationFrame(fitFrame)
  map?.getViewport().removeEventListener('contextmenu', preventContextMenu)
  clearImagery()
  map?.setTarget(undefined)
  map?.dispose()
  map = null
  vectorSource = null
  vectorLayer = null
})
</script>

<style scoped>
.rice-cog-map {
  width: 100%;
  height: 500px;
  border-radius: 8px;
  overflow: hidden;
  background: #dde5ce;
  touch-action: none;
}

.rice-cog-map :deep(.ol-viewport) {
  border-radius: 8px;
}

.rice-cog-map :deep(.rice-cog-scale.ol-control) {
  left: 18px;
  bottom: 16px;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, .78);
  color: #203018;
  font-size: 11px;
  font-weight: 700;
  text-shadow: 0 1px 0 rgba(255, 255, 255, .8);
}

.rice-cog-map :deep(.rice-cog-scale .ol-scale-line-inner) {
  border-color: #26381e;
  color: #203018;
}

@media (max-width: 900px) {
  .rice-cog-map {
    height: 420px;
  }
}
</style>
