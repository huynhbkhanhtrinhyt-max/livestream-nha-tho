import { useEffect, useRef, type CSSProperties } from 'react'
import type { SlideDeck } from '@shared/protocol'
import { cn } from '@/lib/utils'
import { groupLabel } from './deckText'
import { LazyPicture } from './LazyPicture'
import { slidePictures } from './pictures'

interface Props {
  deck: SlideDeck
  /** Slide đang nằm trên cửa sổ chiếu (đếm từ 1). */
  current: number | null
  /** Mấy ô mỗi hàng (nút − + đổi cỡ). */
  columns: number
  /** Tăng khi vừa tải lại ảnh. */
  version: number
  onShow: (index: number) => void
}

/**
 * Lưới slide (Daniel chốt 26/12): bấm ô nào chiếu slide đó. PowerPoint là ảnh, FreeShow là chữ của slide (to nhỏ theo ô). Slide đang chiếu tự
 * cuộn vào giữa. Máy tính: khung cao tới gần đáy cửa sổ (`--box`); 1 ô không bao giờ cao hơn khung.
 */
export function SlideTiles({ deck, current, columns, version, onShow }: Props) {
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const box = list.current
    const tile = current ? box?.querySelector<HTMLElement>(`[data-slide="${current}"]`) : null
    if (box && tile) box.scrollTo({ top: tile.offsetTop - (box.clientHeight - tile.clientHeight) / 2, behavior: 'smooth' })
  }, [current, columns, deck.showId])

  return (
    <div
      ref={list}
      className="relative grid max-h-(--box) w-full gap-2 overflow-y-auto rounded-md border bg-muted/40 p-2 [--box:20rem] md:[--box:max(14rem,calc(100svh-27.5rem))]"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } as CSSProperties}
      role="group"
      aria-label={`Slide của ${deck.title}`}
    >
      {deck.slides.map((slide, i) => {
        const index = i + 1
        const on = index === current
        const group = groupLabel(slide.group)
        return (
          <button
            key={index}
            type="button"
            data-slide={index}
            aria-pressed={on}
            aria-label={`Chiếu slide ${index}${slide.text ? `: ${slide.text}` : ''}`}
            className={cn(
              'w-full max-w-[calc((var(--box)-3rem)*16/9)] justify-self-center overflow-hidden rounded-md border-2 bg-background text-left transition-colors hover:border-zinc-400 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
              on && 'border-red-600 hover:border-red-600',
            )}
            onClick={() => onShow(index)}
          >
            <span className="@container relative flex aspect-video items-center justify-center overflow-hidden bg-zinc-900 text-center text-white">
              {deck.app === 'powerpoint' ? (
                <LazyPicture key={`${version}|${deck.showId}`} take={() => slidePictures.get(deck.showId ?? '', index)} />
              ) : (
                <span className="line-clamp-5 px-[3cqw] text-[max(10px,6.4cqw)] leading-tight whitespace-pre-line">{slide.text.trim() || 'Chỉ có hình'}</span>
              )}
            </span>
            <span className={cn('flex items-center gap-1.5 px-1.5 py-1 text-xs font-semibold', on ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground')}>
              <span className="tabular-nums">{index}</span>
              <span className="truncate">{on ? 'ĐANG CHIẾU' : group}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
