// Cỡ chữ màn chờ tính theo khung chứa (không dùng cqw/vw vì TV đời cũ và khung xem thử): TV 1280×720 hay 1920×1080, laptop,
// khung xem thử đều cùng tỉ lệ; màn điện thoại nhỏ thì có cỡ tối thiểu để đọc được.
import type { StandbyLook } from '@shared/protocol'

const SCALE: Record<StandbyLook['size'], number> = { small: 0.8, medium: 1, large: 1.2 }

/** px của từng phần khi khung là 1280×720, và px tối thiểu. */
const PARTS = {
  logo: { size: 128, min: 34 },
  title: { size: 60, min: 17 },
  text: { size: 30, min: 13 },
  clock: { size: 96, min: 26 },
  footer: { size: 20, min: 11 },
  gap: { size: 24, min: 4 },
} as const

export type StandbySizes = Record<keyof typeof PARTS, number>

export function standbySizes(width: number, height: number, size: StandbyLook['size']): StandbySizes {
  const scale = Math.min(width / 1280, height / 720) * SCALE[size]
  const px = (part: { size: number; min: number }) => Math.round(Math.max(part.min, part.size * scale))
  return {
    logo: px(PARTS.logo),
    title: px(PARTS.title),
    text: px(PARTS.text),
    clock: px(PARTS.clock),
    footer: px(PARTS.footer),
    gap: px(PARTS.gap),
  }
}
