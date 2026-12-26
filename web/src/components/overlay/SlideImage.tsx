import { useEffect, useState } from 'react'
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

interface Props {
  version: number
  size: 'window' | 'full'
  corner: WindowCorner
  scale: WindowSize
  /** Dữ liệu giả: chưa có ảnh thật, vẽ khung mẫu. */
  mock?: boolean
}

/** Ảnh slide ở cửa sổ nhỏ (góc + cỡ tuỳ chọn) hoặc phủ kín. Tải xong ảnh mới rồi mới đổi (không nháy giữa 2 slide). */
export function SlideImage({ version, size, corner, scale, mock }: Props) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    if (mock) return
    let cancelled = false
    const load = async () => {
      const next = `/api/slide-image.jpg?v=${version}`
      try {
        const img = new Image()
        img.src = next
        await img.decode()
        if (!cancelled) setSrc(next)
      } catch {
        // Ảnh lỗi (slide vừa đổi): giữ ảnh cũ, lần đổi sau tải lại
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [version, mock])

  const box =
    size === 'full'
      ? 'absolute inset-0 size-full bg-black object-contain'
      : cn('absolute rounded-[0.6cqw] shadow-2xl ring-[0.25cqw] ring-white/80', WINDOW_WIDTH[scale], WINDOW_CORNER[corner])

  if (mock) {
    return (
      <div className={cn(box, 'flex aspect-video items-center justify-center bg-gradient-to-br from-sky-900 to-indigo-950')}>
        <p className="px-[2cqw] text-center text-[2.4cqw] font-bold text-white" style={{ textShadow: '0 2px 8px rgba(0,0,0,.85)' }}>
          Ảnh slide mẫu
        </p>
      </div>
    )
  }
  return src ? <img src={src} alt="" className={box} /> : null
}
