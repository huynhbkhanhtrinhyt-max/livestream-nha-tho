import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { OverlayDisplay } from '@shared/protocol'
import { overlayService, USE_MOCK } from '@/services/serviceFactory'

/** Cỡ chữ lớn nhất / nhỏ nhất theo bề ngang khung (OBS mở trang này ở 1920×1080). */
const MAX_FONT_VW = 4.2
const MIN_FONT_VW = 2.2
/** Chữ chiếm tối đa chừng này bề ngang, chừa lề 2 bên. */
const MAX_TEXT_WIDTH = 0.92

/**
 * Trang "/loi-bai-hat": Browser Source trong OBS (nền trong suốt). Vẽ theo chế độ người vận hành chọn:
 * lời 2 dòng ở dải mờ mép dưới · ảnh slide nhỏ ở góc · ảnh slide phủ kín. Không có gì thì trống hoàn toàn.
 */
export default function LyricsOverlayPage() {
  const [display, setDisplay] = useState<OverlayDisplay | null>(null)

  useLayoutEffect(() => {
    document.documentElement.style.background = 'transparent'
    document.body.style.background = USE_MOCK ? 'linear-gradient(135deg, #1e293b, #0f172a 60%, #334155)' : 'transparent'
    document.body.style.overflow = 'hidden'
  }, [])

  useEffect(() => overlayService.subscribeDisplay(setDisplay), [])

  if (!display) return null
  if (display.kind === 'lyrics') return <LyricsBand lines={display.lines} />
  return <SlideImage version={display.version} size={display.size} />
}

function LyricsBand({ lines }: { lines: string[] }) {
  const [fontVw, setFontVw] = useState(MAX_FONT_VW)
  const boxRef = useRef<HTMLDivElement>(null)

  // Đo bề ngang thật của từng dòng rồi giảm cỡ chữ cho vừa (font Be Vietnam Pro đã nhúng sẵn).
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    const maxWidth = window.innerWidth * MAX_TEXT_WIDTH
    let size = MAX_FONT_VW
    box.style.fontSize = `${size}vw`
    const widest = () => Math.max(...Array.from(box.children, (child) => (child as HTMLElement).scrollWidth))
    while (widest() > maxWidth && size > MIN_FONT_VW) {
      size = Math.max(MIN_FONT_VW, size * 0.94)
      box.style.fontSize = `${size}vw`
    }
    setFontVw(size)
  }, [lines])

  return (
    <div className="fixed inset-x-0 bottom-[4vh] flex justify-center">
      <div className="w-full bg-black/60 px-[3vw] py-[1.4vh]">
        <div
          key={lines.join('\n')}
          ref={boxRef}
          className="animate-in fade-in flex flex-col items-center leading-tight font-bold text-white duration-200"
          style={{ fontSize: `${fontVw}vw`, textShadow: '0 2px 8px rgba(0,0,0,.85)' }}
        >
          {lines.map((line, i) => (
            <span key={i} className="whitespace-nowrap">
              {line}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * Ảnh slide: tải xong ảnh mới rồi mới đổi (không nháy trắng giữa 2 slide).
 * Góc: trên bên phải, dưới chỗ chữ chạy của TV (TV chạy chữ ở 5% mép trên).
 */
function SlideImage({ version, size }: { version: number; size: 'corner' | 'full' }) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    if (USE_MOCK) return
    const next = `/api/slide-image.jpg?v=${version}`
    const img = new Image()
    img.onload = () => setSrc(next)
    img.src = next
    return () => {
      img.onload = null
    }
  }, [version])

  const box =
    size === 'full'
      ? 'fixed inset-0 h-full w-full bg-black object-contain'
      : 'fixed top-[11vh] right-[2.5vw] w-[34vw] rounded-[0.6vw] shadow-2xl ring-[0.25vw] ring-white/80'

  if (USE_MOCK) {
    return (
      <div className={`${box} flex aspect-video items-center justify-center bg-gradient-to-br from-sky-900 to-indigo-950`}>
        <p className="px-[2vw] text-center text-[2.4vw] font-bold text-white">Ảnh slide mẫu (Đêm nay bên nhau cùng hát lên lời ca)</p>
      </div>
    )
  }
  return src ? <img src={src} alt="" className={box} /> : null
}
