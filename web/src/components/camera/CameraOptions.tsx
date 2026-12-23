import type { ReactNode } from 'react'
import type { CameraChoice, CameraOption } from '@/lib/cameraLenses'
import { QUALITY_LEVELS, type FrameSize, type Quality } from '@/lib/cameraQuality'

interface Props {
  camera: CameraChoice
  /** Camera sau, camera trước, và từng ống kính nếu máy có nhiều. */
  cameras: CameraOption[]
  quality: Quality
  /** Các mức camera này quay được (mức cuối = cao nhất của máy). */
  qualities: Quality[]
  /** Cỡ hình thật đang quay. */
  size: FrameSize | null
  withAudio: boolean
  onCamera: (value: CameraChoice) => void
  onQuality: (value: Quality) => void
  onAudio: (value: boolean) => void
}

const selectClass = 'h-12 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-base text-white'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-1 flex-col gap-1 text-sm text-zinc-400">
      {label}
      {children}
    </label>
  )
}

/** Chọn camera trước/sau, độ nét, có gửi kèm tiếng không. */
export function CameraOptions({ camera, cameras, quality, qualities, size, withAudio, onCamera, onQuality, onAudio }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        <Field label="Camera">
          <select className={selectClass} value={camera} onChange={(e) => onCamera(e.target.value)}>
            {cameras.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Độ nét">
          <select className={selectClass} value={quality} onChange={(e) => onQuality(e.target.value as Quality)}>
            {qualities.map((q) => (
              <option key={q} value={q}>
                {QUALITY_LEVELS[q].label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {size && (
        <p className="text-sm text-zinc-400">
          Đang quay: {size.width}×{size.height}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className="text-base text-zinc-300">Gửi kèm tiếng</span>
        <button
          type="button"
          aria-pressed={withAudio}
          onClick={() => onAudio(!withAudio)}
          className={`h-12 min-w-24 rounded-lg px-4 text-base font-semibold ${withAudio ? 'bg-emerald-600 text-white' : 'bg-zinc-800 text-zinc-300'}`}
        >
          {withAudio ? 'Bật' : 'Tắt'}
        </button>
      </div>
    </div>
  )
}
