import { useLayoutEffect, useRef, useState } from 'react'
import type { StandbyLook, StandbyMedia } from '@shared/protocol'
import { BRAND_LOGO } from '@/config'
import { useNow } from '@/hooks/useNow'
import { formatClock, formatDuration } from '@/lib/format'
import { currentSeason } from '@/lib/season'
import { standbySizes } from '@/lib/standbyLayout'
import { StandbyVideo } from './StandbyVideo'
import { standbyBackground } from './tvStyles'

// Bông tuyết cố định (không random) để màn hình không nhảy mỗi lần vẽ lại.
const FLAKES = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37) % 100,
  size: 3 + (i % 4) * 2,
  duration: 9 + (i % 7) * 1.5,
  delay: -((i * 1.7) % 12),
  opacity: 0.25 + (i % 5) * 0.12,
}))

export type StandbyContent = StandbyMedia & { look: StandbyLook }

interface Props {
  content: StandbyContent
  tvName: string
  /** Thời điểm bắt đầu (giờ máy chính); null = không đếm ngược. */
  countdownTo: number | null
  /** Giờ máy chính − giờ máy này (đồng hồ TV hay sai). */
  clockOffset?: number
  /** Máy này đang tắt tiếng (điện thoại, khung xem thử). */
  muted: boolean
  onVideoError?: () => void
}

/** Màn hình chờ khi chưa phát sóng. Chữ, logo, nền… do người vận hành sửa ở thẻ "Màn chờ trên TV" (Daniel chốt 22/12). */
export function StandbyScreen({ content, tvName, countdownTo, clockOffset = 0, muted, onVideoError }: Props) {
  const { look, image, video, logo } = content
  const boxRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ width: 1280, height: 720 })
  const localNow = useNow(countdownTo === null ? 10_000 : 1000)
  const remaining = countdownTo === null ? 0 : countdownTo - (localNow + clockOffset)
  const season = currentSeason()
  const snow = look.snow === 'on' || (look.snow === 'auto' && season === 'christmas')
  const size = standbySizes(box.width, box.height, look.size)
  const footer = [look.showTvName && tvName, look.footer.show && look.footer.text].filter(Boolean).join(' · ')

  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const measure = () => setBox({ width: el.clientWidth, height: el.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={boxRef} className="absolute inset-0 z-10 overflow-hidden text-white" style={{ background: standbyBackground(image, season) }}>
      {video && <StandbyVideo key={video} src={video} muted={muted || !look.sound} onError={onVideoError} />}
      {(image || video) && <div className="absolute inset-0 bg-black" style={{ opacity: look.dim / 100 }} />}
      {snow &&
        FLAKES.map((f, i) => (
          <span
            key={i}
            className="absolute top-0 rounded-full bg-white"
            style={{
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              animation: `snow-fall ${f.duration}s linear ${f.delay}s infinite`,
            }}
          />
        ))}
      <div className="relative flex h-full flex-col items-center justify-center px-[5%] text-center leading-tight">
        {look.showLogo && (
          <img
            src={logo ?? BRAND_LOGO}
            alt=""
            draggable={false}
            className="object-contain"
            style={{ height: size.logo, maxWidth: size.logo * 3, marginBottom: size.gap }}
          />
        )}
        {look.title.show && look.title.text && (
          <h1 className="font-extrabold text-balance" style={{ fontSize: size.title, marginBottom: size.gap }}>
            {look.title.text}
          </h1>
        )}
        {look.text.show && look.text.text && (
          <p className="max-w-[80%] text-zinc-200" style={{ fontSize: size.text, marginBottom: size.gap }}>
            {look.text.text}
          </p>
        )}
        {look.clock !== 'off' && (
          <p className="font-bold tabular-nums" style={{ fontSize: size.clock, marginBottom: size.gap }}>
            {remaining > 0 ? `Còn ${formatDuration(remaining)}` : formatClock(localNow + clockOffset)}
          </p>
        )}
        {footer && (
          <p className="text-zinc-300" style={{ fontSize: size.footer }}>
            {footer}
          </p>
        )}
      </div>
    </div>
  )
}
