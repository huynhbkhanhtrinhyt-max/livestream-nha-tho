import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { GripVertical } from 'lucide-react'
import { STORAGE_KEYS } from '@/config'
import { DEFAULT_SHARE, nudgeShare, parseShare, previewHeight, shareAt } from '@/lib/columnSplit'
import { readSetting, saveSetting } from '@/lib/localSetting'

/**
 * 2 cột của màn hình điều khiển (Daniel chốt 26/12): kéo thanh ở giữa để chia Xem live và Thiết bị trình chiếu to nhỏ tuỳ ý, bấm đúp để về
 * mặc định; mỗi máy nhớ riêng. Màn hẹp (dưới 1024px) là 1 cột, không có thanh kéo. 2 cột tự xếp: thẻ dài bên này không kéo thẻ bên kia
 * cao theo (Daniel chốt 20/12). Riêng cột phải ngắn hơn thì phần tử cuối (`flex-1`) kéo xuống ngang đáy cột trái, không để trống (29/12).
 */
export function SplitColumns({ left, right }: { left: ReactNode; right: ReactNode }) {
  const grid = useRef<HTMLDivElement>(null)
  const [share, setShare] = useState(() => parseShare(readSetting(STORAGE_KEYS.leftColumn)))

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!grid.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const box = grid.current.getBoundingClientRect()
    setShare(shareAt(event.clientX - box.left, box.width))
  }
  const reset = () => {
    setShare(DEFAULT_SHARE)
    saveSetting(STORAGE_KEYS.leftColumn, null)
  }
  const nudge = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const next = nudgeShare(share, event.key === 'ArrowLeft' ? -0.02 : 0.02)
    setShare(next)
    saveSetting(STORAGE_KEYS.leftColumn, String(next))
  }

  return (
    <div
      ref={grid}
      className="grid gap-y-4 lg:grid-cols-[minmax(28.75rem,var(--left))_1rem_minmax(28.75rem,var(--right))]"
      style={{ '--left': `${share * 100}fr`, '--right': `${(1 - share) * 100}fr`, '--preview-h': `${previewHeight(share)}svh` } as CSSProperties}
    >
      <div className="flex min-w-0 flex-col gap-4 self-start">{left}</div>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Kéo để chia 2 bên to nhỏ"
        aria-valuenow={Math.round(share * 100)}
        title="Kéo để chia 2 bên to nhỏ. Bấm đúp để về như cũ."
        tabIndex={0}
        className="group hidden cursor-col-resize touch-none self-stretch outline-none select-none lg:block"
        onPointerDown={(event) => event.button === 0 && event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={move}
        onLostPointerCapture={() => saveSetting(STORAGE_KEYS.leftColumn, share === DEFAULT_SHARE ? null : String(share))}
        onDoubleClick={reset}
        onKeyDown={nudge}
      >
        <span className="sticky top-[40vh] mx-auto flex h-14 w-3 items-center justify-center rounded-full border bg-background text-muted-foreground transition-colors dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-300 group-hover:border-zinc-400 group-hover:bg-accent group-hover:text-foreground group-focus-visible:ring-2 group-focus-visible:ring-ring group-active:border-zinc-500 group-active:bg-accent">
          <GripVertical className="size-3" />
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-4">{right}</div>
    </div>
  )
}
