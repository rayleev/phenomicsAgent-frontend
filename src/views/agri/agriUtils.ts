import { AGRI_TRAITS, type TraitKey } from '../../api/agri'

export const CROP_META: Record<string, { cn: string; color: string; bg: string }> = {
  rice: { cn: '水稻', color: '#3f6448', bg: '#e5f0e3' },
  soy: { cn: '大豆', color: '#916331', bg: '#f0e0c8' },
  soybean: { cn: '大豆', color: '#916331', bg: '#f0e0c8' },
  rapeseed: { cn: '油菜', color: '#8a6d1f', bg: '#f7ecd2' },
  maize: { cn: '玉米', color: '#9a5f2c', bg: '#f4e4cf' },
  wheat: { cn: '小麦', color: '#7d6536', bg: '#f1e8d6' },
  cotton: { cn: '棉花', color: '#4d5d72', bg: '#e8ecf1' },
  highland_barley: { cn: '青稞', color: '#6d5a3a', bg: '#efe6d6' },
  sugarcane: { cn: '甘蔗', color: '#557a3d', bg: '#e9f1dc' },
  tea: { cn: '茶', color: '#3f6448', bg: '#e5f0e3' },
}

export function cropMeta(crop?: string) {
  return (
    CROP_META[crop || ''] || {
      cn: crop || '其他',
      color: '#5c6370',
      bg: '#efe8da',
    }
  )
}

export function fmtNum(n: number | string | null | undefined): string {
  const v = Number(n)
  return Number.isFinite(v) ? v.toLocaleString('en-US') : '—'
}

export function shortDate(date: string): string {
  return date ? date.slice(5) : ''
}

export function lerpColor(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16))
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16))
  const p = pa.map((v, i) => Math.round(v + (pb[i] - v) * t))
  return '#' + p.map((v) => v.toString(16).padStart(2, '0')).join('')
}

type ColorStop = [number, string]

/**
 * 农业专题图常用的低饱和、明度有序色带。
 * 色带只负责数据等级；影像可见性由地图图层 alpha 控制，避免深色填充盖住底图。
 */
const TRAIT_RAMPS: Record<string, ColorStop[]> = {
  // 胁迫/卷叶：低=湿润绿，高=干旱棕红（直观的语义化顺序色带）
  leafRoll: [
    [0, '#2f7d6d'],
    [0.35, '#8bbf79'],
    [0.62, '#e6cf72'],
    [1, '#b85c38'],
  ],
  // 水分：浅青到深蓝
  water: [
    [0, '#dff0f4'],
    [0.45, '#75b7c8'],
    [1, '#245a8d'],
  ],
  // 生物量：浅米到深紫，避免与植被底图同色
  agb: [
    [0, '#f2eaf4'],
    [0.48, '#b38ac1'],
    [1, '#5b2a6f'],
  ],
  // 密度：浅黄到棕褐
  density: [
    [0, '#f6efd9'],
    [0.5, '#d3ae61'],
    [1, '#7c4a21'],
  ],
  waterArea: [
    [0, '#e1f3ef'],
    [0.48, '#58b7a7'],
    [1, '#176b62'],
  ],
  waterTotal: [
    [0, '#e8edf8'],
    [0.5, '#8498d4'],
    [1, '#34498f'],
  ],
}

function rampColor(stops: ColorStop[], t: number): string {
  const value = Math.min(1, Math.max(0, t))
  for (let i = 0; i < stops.length - 1; i += 1) {
    const [p0, c0] = stops[i]
    const [p1, c1] = stops[i + 1]
    if (value <= p1) {
      return lerpColor(c0, c1, (value - p0) / Math.max(1e-6, p1 - p0))
    }
  }
  return stops[stops.length - 1][1]
}

/** 性状配色：按全图当前日期的 min/max 归一化。 */
export function traitColor(value: number, key: TraitKey, min: number, max: number): string {
  const t = Math.min(1, Math.max(0, (value - min) / (max - min || 1)))
  const ramp = TRAIT_RAMPS[key]
  if (ramp) return rampColor(ramp, t)
  // 未知性状按其动态配色收深，避免多性状共用同一绿色
  return lerpColor('#eef2e6', AGRI_TRAITS.find((m) => m.key === key)?.color || '#6fa37a', t)
}
