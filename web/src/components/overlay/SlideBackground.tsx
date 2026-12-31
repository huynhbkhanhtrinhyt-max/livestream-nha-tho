import { useState } from 'react'
import type { ShowSlide } from '@shared/protocol'
import { cn } from '@/lib/utils'

type Background = NonNullable<ShowSlide['background']>

const FILL = 'absolute inset-0 size-full object-cover'
const same = (a: Background | null, b: Background | null) => a?.url === b?.url

/**
 * Nền (ảnh, video) của slide FreeShow tự vẽ. Đổi nền thì giữ nền cũ nguyên độ sáng ở dưới, nền mới có hình rồi mới hiện dần đè lên: video mất tới 1 giây mới có
 * khung đầu, cho mờ ngay thì đổi bài thấy tối sầm rồi sáng lại (29/12). Bỏ nền thì nền cũ mờ dần đi.
 */
export function SlideBackground({ background, onReady }: { background: Background | null; onReady?: () => void }) {
  const [old, setOld] = useState<Background | null>(null)
  const [now, setNow] = useState(background)
  const [ready, setReady] = useState(false)

  if (!same(now, background)) {
    // Quay lại đúng nền cũ khi nền kia chưa kịp hiện: dùng luôn, khỏi nạp lại.
    const back = old !== null && same(old, background)
    if (back) setOld(null)
    else if (now && ready) setOld(now)
    setNow(background)
    setReady(back)
  }

  const loaded = () => {
    setReady(true)
    onReady?.()
  }

  return (
    <>
      {old && !same(old, now) && (
        <Layer key={old.url} background={old} className={cn(!now && 'animate-out fade-out fill-mode-forwards duration-500')} onGone={() => !now && setOld(null)} />
      )}
      {now && <Layer key={now.url} background={now} className={cn('transition-opacity duration-500', !ready && 'opacity-0')} onReady={loaded} onShown={() => ready && setOld(null)} />}
    </>
  )
}

interface LayerProps {
  background: Background
  className?: string
  onReady?: () => void
  onShown?: () => void
  onGone?: () => void
}

/** File hỏng cũng tính là xong, kẻo nền của bài trước nằm lại mãi. */
function Layer({ background: { url, kind, loop }, className, onReady, onShown, onGone }: LayerProps) {
  const shared = { className: cn(FILL, className), onError: onReady, onTransitionEnd: onShown, onAnimationEnd: onGone }
  if (kind === 'image') return <img src={url} alt="" onLoad={onReady} {...shared} />
  return <video src={url} autoPlay muted playsInline loop={loop} preload="auto" onLoadedData={onReady} {...shared} />
}
