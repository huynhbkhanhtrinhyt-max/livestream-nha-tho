import { useEffect, useRef, useState } from 'react'
import type { ShowSlide } from '@shared/protocol'
import { cn } from '@/lib/utils'

type Background = NonNullable<ShowSlide['background']>

const FILL = 'absolute inset-0 size-full object-cover'
/** Ảnh có sẵn trong bộ nhớ thì nạp xong trước cả khi trình duyệt kịp vẽ lúc còn trong suốt: hiện bật lên, không mờ dần (đo 1/1/2027). Chờ một nhịp rồi mới cho hiện. */
const PAINT_MS = 40
/** Slide PowerPoint chiếu bằng ảnh (có `fit`): mờ dần đúng như chữ của FreeShow, 0,5 giây, nhịp "sine" (Daniel yêu cầu 1/1/2027, trước là 0,3 giây). */
const SLIDE_FADE = 'duration-500 ease-[cubic-bezier(0.37,0,0.63,1)]'
const same = (a: Background | null, b: Background | null) => a?.url === b?.url

interface Stacked {
  id: number
  background: Background
  /** Đã có hình: đang hiện dần hoặc đã hiện hết. */
  ready: boolean
}

/**
 * Nền (ảnh, video) của slide FreeShow tự vẽ. Đổi nền thì giữ nền cũ ở dưới, nền mới có hình rồi mới hiện dần đè lên: video mất tới 1 giây mới có khung đầu, cho mờ
 * ngay thì đổi bài thấy tối sầm rồi sáng lại (29/12). Bấm qua slide dồn dập thì các nền đang hiện dở xếp chồng và hiện tiếp, nền nào hiện hết mới bỏ các nền dưới nó:
 * bỏ sớm là tối một nhịp (đo 1/1/2027). Bỏ nền thì nền cũ mờ dần đi.
 */
export function SlideBackground({ background, onReady }: { background: Background | null; onReady?: () => void }) {
  const [wanted, setWanted] = useState(background)
  const [layers, setLayers] = useState<Stacked[]>(background ? [{ id: 0, background, ready: false }] : [])
  const [nextId, setNextId] = useState(1)
  const painting = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(painting.current), [])

  if (!same(wanted, background)) {
    setWanted(background)
    // Nền chưa kịp có hình thì bỏ luôn. Quay lại đúng nền trên cùng: dùng tiếp, khỏi nạp lại.
    const kept = layers.filter(({ ready }) => ready)
    const back = same(kept.at(-1)?.background ?? null, background)
    setLayers(background && !back ? [...kept, { id: nextId, background, ready: false }] : kept)
    setNextId(nextId + 1)
  }

  const loaded = (id: number) => {
    clearTimeout(painting.current)
    painting.current = setTimeout(() => setLayers((all) => all.map((layer) => (layer.id === id ? { ...layer, ready: true } : layer))), PAINT_MS)
    onReady?.()
  }
  /** Nền này đã phủ kín: các nền dưới nó thôi không cần. */
  const shown = (id: number) => setLayers((all) => all.slice(Math.max(0, all.findIndex((layer) => layer.id === id))))

  return layers.map(({ id, background: picture, ready }) => (
    <Layer
      key={id}
      background={picture}
      className={cn('transition-opacity', picture.fit ? SLIDE_FADE : 'duration-500', !ready && 'opacity-0', !background && 'animate-out fade-out fill-mode-forwards duration-500')}
      onReady={() => loaded(id)}
      onShown={() => shown(id)}
      onGone={() => !background && setLayers([])}
    />
  ))
}

interface LayerProps {
  background: Background
  className?: string
  onReady?: () => void
  onShown?: () => void
  onGone?: () => void
}

/** File hỏng cũng tính là xong, kẻo nền của bài trước nằm lại mãi. */
function Layer({ background: { url, kind, loop, fit }, className, onReady, onShown, onGone }: LayerProps) {
  const shared = { className: cn(FILL, fit && 'bg-black object-contain', className), onError: onReady, onTransitionEnd: onShown, onAnimationEnd: onGone }
  if (kind === 'image') return <img src={url} alt="" onLoad={onReady} {...shared} />
  return <video src={url} autoPlay muted playsInline loop={loop} preload="auto" onLoadedData={onReady} {...shared} />
}
