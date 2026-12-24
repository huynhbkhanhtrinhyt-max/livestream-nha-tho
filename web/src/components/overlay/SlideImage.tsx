import { useEffect, useState } from 'react'
import type { WindowCorner, WindowSize } from '@shared/protocol'
import { keyGreen } from '@/lib/chromaKey'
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
  chroma: boolean
  /** Dữ liệu giả: chưa có ảnh thật, vẽ khung mẫu. */
  mock?: boolean
}

/** Tải ảnh slide; xoá nền xanh thì vẽ qua canvas rồi đổi sang ảnh PNG trong suốt. */
async function loadSlide(src: string, chroma: boolean): Promise<string> {
  const img = new Image()
  img.src = src
  await img.decode()
  if (!chroma) return src
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return src
  context.drawImage(img, 0, 0)
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
  keyGreen(pixels.data)
  context.putImageData(pixels, 0, 0)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  return blob ? URL.createObjectURL(blob) : src
}

/** Ảnh slide ở cửa sổ nhỏ (góc + cỡ tuỳ chọn) hoặc phủ kín. Tải xong ảnh mới rồi mới đổi (không nháy giữa 2 slide). */
export function SlideImage({ version, size, corner, scale, chroma, mock }: Props) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    if (mock) return
    let cancelled = false
    let created: string | null = null
    const load = async () => {
      try {
        const next = await loadSlide(`/api/slide-image.jpg?v=${version}`, chroma)
        const isBlob = next.startsWith('blob:')
        // Slide đã đổi trong lúc đang xử lý: bỏ ảnh này, trả bộ nhớ ngay (OBS chạy nhiều giờ).
        if (cancelled) {
          if (isBlob) URL.revokeObjectURL(next)
          return
        }
        if (isBlob) created = next
        setSrc(next)
      } catch {
        // Ảnh lỗi (slide vừa đổi): giữ ảnh cũ, lần đổi sau tải lại
      }
    }
    void load()
    return () => {
      cancelled = true
      if (created) setTimeout(() => URL.revokeObjectURL(created as string), 2000)
    }
  }, [version, chroma, mock])

  const box =
    size === 'full'
      ? cn('absolute inset-0 size-full object-contain', !chroma && 'bg-black')
      : cn('absolute', WINDOW_WIDTH[scale], WINDOW_CORNER[corner], !chroma && 'rounded-[0.6cqw] shadow-2xl ring-[0.25cqw] ring-white/80')

  if (mock) {
    return (
      <div
        className={cn(
          box,
          'flex aspect-video items-center justify-center',
          chroma ? 'bg-transparent' : 'bg-gradient-to-br from-sky-900 to-indigo-950',
        )}
      >
        <p className="px-[2cqw] text-center text-[2.4cqw] font-bold text-white" style={{ textShadow: '0 2px 8px rgba(0,0,0,.85)' }}>
          {chroma ? 'Chữ slide (nền xanh đã xoá)' : 'Ảnh slide mẫu'}
        </p>
      </div>
    )
  }
  return src ? <img src={src} alt="" className={box} /> : null
}
