import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { slideFrame, type SlideFrame } from './slideFrame'

interface Props extends SlideFrame {
  url: string
  /** Dữ liệu giả: chưa có ảnh thật, vẽ khung mẫu. */
  mock?: boolean
}

/** Ảnh slide ở cửa sổ nhỏ (góc + cỡ tuỳ chọn) hoặc phủ kín. Tải xong ảnh mới rồi mới đổi (không nháy giữa 2 slide). */
export function SlideImage({ url, mock, ...frame }: Props) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    if (mock) return
    let cancelled = false
    const load = async () => {
      try {
        const img = new Image()
        img.src = url
        await img.decode()
        if (!cancelled) setSrc(url)
      } catch {
        // Ảnh lỗi (slide vừa đổi): giữ ảnh cũ, lần đổi sau tải lại
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [url, mock])

  const box = slideFrame(frame)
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
