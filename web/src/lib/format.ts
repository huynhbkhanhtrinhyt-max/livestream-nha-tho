import { QUALITY_KBPS } from '@/config'

const pad = (n: number) => String(n).padStart(2, '0')

/** 3723000 ms → "01:02:03"; dưới 1 giờ → "42:10". */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

/** Thời điểm → "18:30". */
export function formatClock(ts: number): string {
  const d = new Date(ts)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 3480 → "3,5 Mbps"; 900 → "900 kbps". */
export function formatBitrate(kbps: number): string {
  if (kbps >= 1000) return `${(kbps / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} Mbps`
  return `${Math.round(kbps)} kbps`
}

export type Quality = 'good' | 'fair' | 'poor'

export function qualityFromBitrate(kbps: number): Quality {
  if (kbps >= QUALITY_KBPS.good) return 'good'
  if (kbps >= QUALITY_KBPS.fair) return 'fair'
  return 'poor'
}

export const QUALITY_LABEL: Record<Quality, string> = {
  good: 'Tốt',
  fair: 'Trung bình',
  poor: 'Yếu',
}
