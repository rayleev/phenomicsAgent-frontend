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

/** 性状配色：按全图当前日期的 min/max 归一化。 */
export function traitColor(value: number, key: TraitKey, min: number, max: number): string {
  const t = Math.min(1, Math.max(0, (value - min) / (max - min || 1)))
  switch (key) {
    case 'leafRoll':
      return t < 0.5
        ? lerpColor('#e5f0e3', '#d9cfae', t * 2)
        : lerpColor('#d9cfae', '#d4a373', (t - 0.5) * 2)
    case 'water':
      return lerpColor('#e3eef5', '#6f8fb0', t)
    case 'agb':
      return lerpColor('#f0e7f2', '#8f6b98', t)
    case 'density':
      return lerpColor('#f1ece0', '#9c7c4d', t)
    case 'waterArea':
      return lerpColor('#e6f1f0', '#5b9aa9', t)
    case 'waterTotal':
      return lerpColor('#e9edf6', '#7386bd', t)
    default:
      // 未知性状按其动态配色收深，避免多性状共用同一绿色
      return lerpColor('#eef2e6', AGRI_TRAITS.find((m) => m.key === key)?.color || '#6fa37a', t)
  }
}
