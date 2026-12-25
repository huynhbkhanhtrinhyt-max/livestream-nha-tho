import type { ReactNode, RefObject } from 'react'
import { Minimize } from 'lucide-react'
import { usePinchZoom } from '@/hooks/usePinchZoom'

const CORNER = 'absolute z-30 inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full bg-black/60 px-3 text-sm font-bold text-white'

interface Props {
  /** Khung nhận ngón tay (cả khung hình, kể cả lớp đè lên trên). */
  frameRef: RefObject<HTMLElement | null>
  /** Đang có hình để phóng. */
  enabled: boolean
  /** iPhone: đang phóng kín màn hình ngay trong trang → có nút thu nhỏ. */
  onExitFill?: () => void
  children: ReactNode
}

/**
 * Bọc quanh video: phóng to bằng 2 ngón, thả tay giữ nguyên (Daniel chốt 25/12). Đang phóng thì có nút [1×] ở góc để về cỡ thường.
 * Chỉ phóng hình, chữ chạy và nút đè lên vẫn cỡ thường. TV và chuột không có ngón tay nên không bị ảnh hưởng.
 */
export function ZoomFrame({ frameRef, enabled, onExitFill, children }: Props) {
  const { zoomed, reset, style } = usePinchZoom(frameRef, enabled)
  return (
    <>
      <div className="absolute inset-0" style={style}>
        {children}
      </div>
      {zoomed && (
        <button type="button" className={`${CORNER} top-2 right-2`} aria-label="Về cỡ thường" onClick={reset}>
          1×
        </button>
      )}
      {onExitFill && (
        <button type="button" className={`${CORNER} top-2 left-2`} onClick={onExitFill}>
          <Minimize className="size-4" /> Thu nhỏ
        </button>
      )}
    </>
  )
}
