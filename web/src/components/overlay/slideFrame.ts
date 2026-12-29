import type { WindowCorner, WindowSize } from '@shared/protocol'
import { cn } from '@/lib/utils'

/** Bề ngang cửa sổ nhỏ theo cỡ (% bề ngang khung). */
const WINDOW_WIDTH: Record<WindowSize, string> = { small: 'w-[24cqw]', medium: 'w-[34cqw]', large: 'w-[46cqw]' }
/** Sát cả 4 góc (Daniel chốt 24/12): chữ chạy của TV đi ngang qua cửa sổ ở góc trên. Số đo giống server/src/services/hdmiLayout.ts. */
const WINDOW_CORNER: Record<WindowCorner, string> = {
  'top-left': 'top-[1.2cqw] left-[1.2cqw]',
  'top-right': 'top-[1.2cqw] right-[1.2cqw]',
  'bottom-left': 'bottom-[1.2cqw] left-[1.2cqw]',
  'bottom-right': 'bottom-[1.2cqw] right-[1.2cqw]',
}

export interface SlideFrame {
  size: 'window' | 'full'
  corner: WindowCorner
  scale: WindowSize
}

/** Chỗ đặt slide: cửa sổ nhỏ (góc + cỡ) hoặc phủ kín. */
export const slideFrame = ({ size, corner, scale }: SlideFrame): string =>
  size === 'full' ? 'absolute inset-0 size-full bg-black object-contain' : cn('absolute rounded-[0.6cqw] shadow-2xl ring-[0.25cqw] ring-white/80', WINDOW_WIDTH[scale], WINDOW_CORNER[corner])
