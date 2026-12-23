import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { MobileTab } from '../MobileTabBar'
import { placeCard, unionBox, type Box } from './guidePlacement'
import type { GuideStep } from './guideSteps'

/** Chỗ sáng rộng hơn nút một chút cho dễ thấy. */
const PADDING = 8
/** Thanh trên cùng (64px) nằm đè lên trang: chỗ cần chỉ mà cao thì cuộn sao cho đầu của nó nằm dưới thanh này. */
const HEADER_SPACE = 84
/** Trang tự đổi bố cục (dữ liệu mới, xoay máy): đo lại chừng này mili-giây 1 lần. */
const MEASURE_MS = 200

const elementsOf = (step: GuideStep) => step.targets.flatMap((id) => [...document.querySelectorAll<HTMLElement>(`[data-guide="${id}"]`)])

interface Props {
  steps: GuideStep[]
  /** Điện thoại: mở tab có chỗ cần chỉ. */
  onTab: (tab: MobileTab) => void
  onClose: () => void
}

/**
 * Hướng dẫn cho người mới (Daniel chốt 23/12): tối cả trang, chỉ sáng chỗ đang nói tới, khung chữ nhỏ bên cạnh. Trong lúc xem
 * thì không bấm được nút thật (khỏi lỡ tay phát sóng). Phím Esc = bỏ qua.
 */
export function GuideTour({ steps, onTab, onClose }: Props) {
  const [index, setIndex] = useState(0)
  const [layout, setLayout] = useState<{ target: Box | null; top: number; left: number } | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const step = steps[index]
  const last = index === steps.length - 1

  useLayoutEffect(() => {
    onTab(step.tab)
    const measure = () => {
      const card = cardRef.current
      if (!card) return
      const box = unionBox(elementsOf(step).map((el) => el.getBoundingClientRect()))
      const target = box && { top: box.top - PADDING, left: box.left - PADDING, width: box.width + PADDING * 2, height: box.height + PADDING * 2 }
      const spot = placeCard(target, { width: card.offsetWidth, height: card.offsetHeight }, { width: window.innerWidth, height: window.innerHeight })
      const next = { target, ...spot }
      setLayout((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next))
    }
    // Chờ tab vừa mở vẽ xong rồi mới cuộn tới chỗ cần chỉ.
    const frame = requestAnimationFrame(() => {
      const first = elementsOf(step)[0]
      if (first && first.offsetHeight > window.innerHeight / 2) window.scrollTo({ top: first.getBoundingClientRect().top + window.scrollY - HEADER_SPACE })
      else first?.scrollIntoView({ block: 'center' })
      measure()
      nextRef.current?.focus({ preventScroll: true })
    })
    const timer = setInterval(measure, MEASURE_MS)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      cancelAnimationFrame(frame)
      clearInterval(timer)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [step, onTab])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Hướng dẫn sử dụng">
      {layout?.target ? (
        <div
          className="pointer-events-none fixed rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.65)] ring-4 ring-amber-400 transition-all duration-200"
          style={layout.target}
        />
      ) : (
        <div className="fixed inset-0 bg-black/65" />
      )}
      <div
        ref={cardRef}
        className="fixed w-[min(24rem,calc(100vw-1.75rem))] space-y-3 rounded-xl bg-background p-5 shadow-2xl"
        style={layout ? { top: layout.top, left: layout.left } : { visibility: 'hidden' }}
      >
        <p className="text-sm font-semibold text-muted-foreground">
          Bước {index + 1}/{steps.length}
        </p>
        <div className="space-y-1" aria-live="polite">
          <p className="text-2xl font-bold">{step.title}</p>
          <p className="text-lg leading-snug">{step.text}</p>
        </div>
        <div className="flex items-center gap-2 pt-1">
          {!last && (
            <Button variant="ghost" className="h-11 px-3 text-base text-muted-foreground" onClick={onClose}>
              Bỏ qua
            </Button>
          )}
          <div className="ml-auto flex gap-2">
            {index > 0 && (
              <Button variant="outline" className="h-11 text-base" onClick={() => setIndex(index - 1)}>
                Quay lại
              </Button>
            )}
            <Button ref={nextRef} className="h-11 px-6 text-base font-bold" onClick={() => (last ? onClose() : setIndex(index + 1))}>
              {last ? 'Xong' : 'Tiếp'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
