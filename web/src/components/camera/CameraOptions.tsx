import type { ReactNode } from 'react'
import type { Facing, Quality } from '@/hooks/useCameraSender'

interface Props {
  facing: Facing
  quality: Quality
  withAudio: boolean
  onFacing: (value: Facing) => void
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
export function CameraOptions({ facing, quality, withAudio, onFacing, onQuality, onAudio }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        <Field label="Camera">
          <select className={selectClass} value={facing} onChange={(e) => onFacing(e.target.value as Facing)}>
            <option value="environment">Camera sau</option>
            <option value="user">Camera trước</option>
          </select>
        </Field>
        <Field label="Độ nét">
          <select className={selectClass} value={quality} onChange={(e) => onQuality(e.target.value as Quality)}>
            <option value="720">720p (nên dùng)</option>
            <option value="1080">1080p (nét hơn, tốn mạng)</option>
          </select>
        </Field>
      </div>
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
