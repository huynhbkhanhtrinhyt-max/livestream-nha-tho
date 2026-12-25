import type { StandbyLook } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { FileButton } from './FileButton'
import { ShowCheckbox } from './ShowCheckbox'
import type { BackgroundKind } from './standbyDraft'

const NOTE: Record<BackgroundKind, string> = {
  default: 'Nền tối theo mùa: đỏ/xanh Giáng sinh, xanh đêm ngày thường.',
  image: 'Nên chọn ảnh ngang.',
  video: 'Tối đa 5 phút, 500 MB. Bấm LƯU xong, máy chính chuyển video cho TV đọc được rồi TV mới đổi. Điện thoại chỉ hiện 1 ảnh của video.',
}

interface Props {
  kind: BackgroundKind
  look: StandbyLook
  onLook: (patch: Partial<StandbyLook>) => void
  onPick: (file: File) => void
  onDefault: () => void
  /** Trình duyệt này không phát được video vừa chọn (vd video iPhone). */
  previewFailed: boolean
}

/** Nền màn chờ: mặc định theo mùa, ảnh hoặc video (Daniel chốt 22/12). */
export function BackgroundField({ kind, look, onLook, onPick, onDefault, previewFailed }: Props) {
  return (
    <section className="space-y-2 rounded-lg border p-3">
      <p className="text-base font-semibold">
        Nền: {kind === 'default' ? 'mặc định' : kind === 'image' ? 'ảnh' : 'video'}
      </p>
      <div className="flex flex-wrap gap-2">
        <FileButton label="Chọn ảnh" accept="image/*" onPick={onPick} />
        <FileButton label="Chọn video" accept="video/*,.mkv" onPick={onPick} />
        {kind !== 'default' && (
          <Button type="button" variant="ghost" className="h-10" onClick={onDefault}>
            Dùng nền mặc định
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{NOTE[kind]}</p>
      {kind === 'video' && previewFailed && (
        <p className="text-xs text-amber-600 dark:text-amber-400">Máy này không xem thử được video này. Cứ bấm LƯU: máy chính chuyển xong thì TV vẫn xem được.</p>
      )}
      {kind !== 'default' && (
        <label className="flex min-h-10 items-center gap-3 text-sm font-medium">
          <span className="shrink-0">Làm tối nền</span>
          <input
            type="range"
            min={0}
            max={80}
            step={5}
            value={look.dim}
            onChange={(e) => onLook({ dim: Number(e.target.value) })}
            className="h-10 min-w-0 flex-1 accent-zinc-900"
          />
          <span className="w-10 text-right tabular-nums">{look.dim}%</span>
        </label>
      )}
      {kind === 'video' && (
        <>
          <ShowCheckbox label="Phát tiếng của video trên TV" checked={look.sound} onChange={(sound) => onLook({ sound })} />
          {look.sound && <p className="text-xs text-muted-foreground">Mỗi TV tự phát riêng nên các TV gần nhau có thể nghe lệch tiếng.</p>}
        </>
      )}
    </section>
  )
}
