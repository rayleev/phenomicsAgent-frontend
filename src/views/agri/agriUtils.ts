import type { TraitKey } from '../../api/agri'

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

export type TraitRampKind = 'sequential' | 'stress' | 'biomass'

export interface TraitRamp {
  kind: TraitRampKind
  label: string
  stops: ColorStop[]
}

/**
 * 科研专题图色带：
 * - 普通连续指标采用 ColorBrewer YlGnBu，明度单调、印刷和屏幕均较稳定；
 * - 干旱/卷叶采用 ColorBrewer YlOrBr，深棕色只出现在高胁迫端；
 * - 生物量采用感知均匀的 Viridis，避免红绿通道依赖。
 */
const SCIENTIFIC_RAMPS: Record<TraitRampKind, TraitRamp> = {
  sequential: {
    kind: 'sequential',
    label: 'YlGnBu 顺序色带 · 低值浅、高值深',
    stops: [
      [0, '#ffffd9'],
      [0.18, '#edf8b1'],
      [0.38, '#c7e9b4'],
      [0.58, '#7fcdbb'],
      [0.78, '#41b6c4'],
      [1, '#225ea8'],
    ],
  },
  stress: {
    kind: 'stress',
    label: 'YlOrBr 胁迫色带 · 低胁迫浅黄、高胁迫深棕',
    stops: [
      [0, '#ffffd4'],
      [0.2, '#fee391'],
      [0.45, '#fec44f'],
      [0.68, '#fe9929'],
      [0.85, '#d95f0e'],
      [1, '#7f2704'],
    ],
  },
  biomass: {
    kind: 'biomass',
    label: 'Viridis 感知均匀色带 · 色盲友好',
    stops: [
      [0, '#440154'],
      [0.25, '#3b528b'],
      [0.5, '#21918c'],
      [0.75, '#5ec962'],
      [1, '#fde725'],
    ],
  },
}

const TRAIT_RAMP_BY_KEY: Record<string, TraitRampKind> = {
  leafRoll: 'stress',
  biomass: 'biomass',
  agb: 'biomass',
  density: 'sequential',
  water: 'sequential',
  waterArea: 'sequential',
  waterTotal: 'sequential',
}

export function traitRampMeta(key: TraitKey): TraitRamp {
  return SCIENTIFIC_RAMPS[TRAIT_RAMP_BY_KEY[key] || 'sequential']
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
  return rampColor(traitRampMeta(key).stops, t)
}
