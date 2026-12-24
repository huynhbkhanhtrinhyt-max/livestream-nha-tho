import type { ReactNode } from 'react'
import type { CameraChoice, CameraOption } from '@/lib/cameraLenses'
import { formatFrameSize, limitQuality, QUALITY_LEVELS, RATE_LABELS, type FrameRate, type FrameSize, type Quality } from '@/lib/cameraQuality'

interface Props {
  camera: CameraChoice
  /** Camera sau, camera trước, và từng ống kính nếu máy có nhiều. */
  cameras: CameraOption[]
  quality: Quality
  /** Các mức camera này quay được (mức cuối = cao nhất của máy). */
  qualities: Quality[]
  /** Người vận hành giới hạn: mức cao hơn bị khoá. */
  maxQuality: Quality | null
  rate: FrameRate
  /** Số hình/giây camera này quay được. */
  rates: FrameRate[]
  /** Cỡ hình + số hình/giây thật đang quay. */
  size: FrameSize | null
  withAudio: boolean
  onCamera: (value: CameraChoice) => void
  onQuality: (value: Quality) => void
  onRate: (value: FrameRate) => void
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

/** Chọn camera trước/sau, độ nét, số hình/giây, có gửi kèm tiếng không. */
export function CameraOptions(props: Props) {
  const { camera, cameras, quality, qualities, maxQuality, rate, rates, size, withAudio, onCamera, onQuality, onRate, onAudio } = props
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
        <Field label="Số hình/giây">
          <select className={selectClass} value={rate} onChange={(e) => onRate(e.target.value === '60' ? 60 : 30)}>
            {rates.map((r) => (
              <option key={r} value={r}>
                {rates.length > 1 ? RATE_LABELS[r] : `${r} (cao nhất)`}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Độ nét">
        <select className={selectClass} value={quality} onChange={(e) => onQuality(e.target.value as Quality)}>
          {qualities.map((q) => {
            const locked = limitQuality(q, maxQuality) !== q
            return (
              <option key={q} value={q} disabled={locked}>
                {QUALITY_LEVELS[q].label}
                {locked && ' (đang khoá)'}
              </option>
            )
          })}
        </select>
      </Field>
      {size && <p className="text-sm text-zinc-400">Đang quay: {formatFrameSize(size)}</p>}
      {size && rates.length === 1 && (
        <p className="text-sm text-amber-400">
          Điện thoại này chỉ cho phần mềm khác quay {rates[0]} hình/giây, dù ứng dụng Camera của máy có thể quay 60.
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
