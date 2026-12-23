import { Minus, Plus } from 'lucide-react'
import { formatZoom, nudgeZoom, stepToZoom, ZOOM_STEPS, zoomToStep, type ZoomRange } from '@/lib/cameraZoom'

interface Props {
  /** null = điện thoại không cho chỉnh zoom. */
  range: ZoomRange | null
  value: number | null
  onChange: (value: number) => void
}

const buttonClass = 'flex h-12 items-center justify-center rounded-lg bg-zinc-800 text-base font-semibold text-white active:bg-zinc-700'

/** Zoom của điện thoại: thanh kéo + nút − / + và 2 nút nhảy thẳng tới Xa nhất / Gần nhất. */
export function ZoomControl({ range, value, onChange }: Props) {
  if (!range || value === null) return <p className="text-sm text-zinc-400">Zoom: trình duyệt của điện thoại này không cho chỉnh.</p>
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-zinc-400">
        Zoom: <span className="text-base font-semibold text-white">{formatZoom(value, range)}</span>
      </p>
      <div className="flex items-center gap-3">
        <button type="button" aria-label="Zoom xa hơn" className={`${buttonClass} w-12 shrink-0`} onClick={() => onChange(nudgeZoom(value, -1, range))}>
          <Minus className="size-5" />
        </button>
        <input
          type="range"
          aria-label="Zoom"
          min={0}
          max={ZOOM_STEPS}
          value={zoomToStep(value, range)}
          onChange={(e) => onChange(stepToZoom(Number(e.target.value), range))}
          className="h-12 w-full accent-red-600"
        />
        <button type="button" aria-label="Zoom gần hơn" className={`${buttonClass} w-12 shrink-0`} onClick={() => onChange(nudgeZoom(value, 1, range))}>
          <Plus className="size-5" />
        </button>
      </div>
      <div className="flex gap-3">
        <button type="button" className={`${buttonClass} flex-1`} onClick={() => onChange(range.min)}>
          Xa nhất
        </button>
        <button type="button" className={`${buttonClass} flex-1`} onClick={() => onChange(range.max)}>
          Gần nhất
        </button>
      </div>
    </div>
  )
}
