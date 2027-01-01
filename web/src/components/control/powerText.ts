// Chữ của nút "Sức máy" (Daniel yêu cầu 1/1/2027). Hàm thuần để test được.
import type { Power, PowerDetail, PowerLevel, StreamLag } from '@shared/protocol'
import type { Tone } from './tone'

/** Phần mềm của hệ thống live: nặng cũng không được bảo người dùng đóng. */
const OURS = new Set(['OBS', 'PowerPoint', 'FreeShow', 'Live Nhà Thờ', 'Windows', 'Diệt virus của Windows', 'Cập nhật Windows', 'Microsoft Edge'])

export const LEVEL: Record<PowerLevel, { label: string; tone: Tone }> = {
  ok: { label: 'Tốt', tone: 'ok' },
  busy: { label: 'Hơi nặng', tone: 'warn' },
  heavy: { label: 'Quá tải', tone: 'live' },
}

/** Hình live đang giật thì dù CPU còn trống cũng là nặng. */
export const levelOf = (power: Power, lag: StreamLag | null | undefined): PowerLevel => (lag ? 'heavy' : power.level)

/** Việc nên làm, 1 câu. `light`: đang chiếu PowerPoint bằng ảnh rồi. */
export function powerAdvice(level: PowerLevel, power: Power, detail: PowerDetail | null, light: boolean): string {
  if (level === 'ok') return 'Máy đang chạy tốt.'
  const other = detail?.apps.find(({ name, cpu }) => !OURS.has(name) && cpu >= 5)
  if (other) return `Đóng bớt ${other.name} cho nhẹ máy.`
  if (power.ramGb > 0 && power.ramGb - power.ramUsedGb < 1.2) return 'RAM gần đầy: đóng bớt phần mềm không dùng.'
  return light ? 'Đóng bớt phần mềm không dùng trên máy chính.' : 'Bấm nút dưới đây để chiếu PowerPoint bằng ảnh cho nhẹ.'
}
