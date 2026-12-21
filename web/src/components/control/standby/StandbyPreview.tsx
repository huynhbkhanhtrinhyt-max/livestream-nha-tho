import { useEffect, useRef, useState } from 'react'
import { StandbyScreen } from '@/components/viewer/StandbyScreen'

/** Vẽ màn chờ ở cỡ TV rồi thu nhỏ vừa khung: chữ, logo, đồng hồ, ảnh nền y như TV thấy. */
const BASE_WIDTH = 1280
const BASE_HEIGHT = 720

/**
 * Xem thử màn chờ trên TV (Daniel yêu cầu 22/12): dùng đúng component màn chờ của TV, nên chữ đang gõ (chưa lưu) và
 * ảnh nền mới đều thấy ngay tại đây trước khi TV thấy.
 */
export function StandbyPreview({ text, image }: { text: string; image: string | null }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    // ResizeObserver gọi 1 lần ngay khi bắt đầu theo dõi, rồi mỗi khi khung đổi cỡ (xoay máy, thu nhỏ cửa sổ).
    const observer = new ResizeObserver(() => setScale(box.clientWidth / BASE_WIDTH))
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  return (
    <figure className="space-y-1">
      <figcaption className="text-xs font-medium text-muted-foreground">Xem thử: TV ở màn chờ thấy y như vầy</figcaption>
      <div ref={boxRef} className="relative aspect-video w-full overflow-hidden rounded-md bg-zinc-950">
        {scale > 0 && (
          <div
            className="absolute top-0 left-0 origin-top-left"
            style={{ width: BASE_WIDTH, height: BASE_HEIGHT, transform: `scale(${scale})` }}
            aria-hidden
          >
            <StandbyScreen text={text} tvName="Tầng 1" image={image} />
          </div>
        )}
      </div>
    </figure>
  )
}
