import { Check } from 'lucide-react'
import type { ProjectorSettings, ProjectorSettingsPatch } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { CORNERS, MODES, SIZES } from './projectorText'

interface Props {
  name: string
  settings: ProjectorSettings
  disabled: boolean
  /** `done`: câu báo khi xong (toast). */
  onChange: (patch: ProjectorSettingsPatch, done?: string) => void
  /** Chú thích sau tên (mặc định "(máy này nhớ riêng)"). */
  note?: string
}

const pill = (on: boolean) => cn('h-9 px-3 text-sm', on && 'bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white')

/**
 * Cách hiện của máy đang lên hình (mỗi máy nhớ riêng): Tắt · Lời tự động · Cửa sổ nhỏ · Toàn màn hình;
 * xoá nền xanh (khi hiện ảnh slide); vị trí + cỡ cửa sổ nhỏ.
 */
export function ProjectorOptions({ name, settings, disabled, onChange, note = '(máy này nhớ riêng)' }: Props) {
  const { mode, chroma, corner, size } = settings
  const imageMode = mode === 'window' || mode === 'full'

  return (
    <div className="space-y-3 rounded-md bg-muted/40 p-3">
      <p className="text-sm text-muted-foreground">
        Cách hiện của <span className="font-medium text-foreground">{name}</span> {note}
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MODES.map((m) => (
          <Button
            key={m.mode}
            variant={mode === m.mode ? 'default' : 'outline'}
            aria-pressed={mode === m.mode}
            className={cn('h-11 text-base font-semibold', mode === m.mode && m.mode !== 'off' && 'bg-red-600 hover:bg-red-700')}
            disabled={disabled}
            onClick={() => onChange({ mode: m.mode }, m.done)}
          >
            {m.label}
          </Button>
        ))}
      </div>

      {imageMode && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button
            variant="outline"
            aria-pressed={chroma}
            className={pill(chroma)}
            disabled={disabled}
            onClick={() => onChange({ chroma: !chroma }, chroma ? 'Đã tắt xoá nền xanh' : 'Đang xoá nền xanh của slide')}
          >
            {chroma && <Check />} Xoá nền xanh lá
          </Button>
          {mode === 'window' && (
            <>
              <div className="flex items-center gap-1.5" role="group" aria-label="Vị trí cửa sổ nhỏ">
                <span className="mr-1 text-sm text-muted-foreground">Vị trí</span>
                {CORNERS.map((c) => (
                  <Button
                    key={c.corner}
                    variant="outline"
                    aria-pressed={corner === c.corner}
                    className={pill(corner === c.corner)}
                    disabled={disabled}
                    onClick={() => onChange({ corner: c.corner })}
                  >
                    {c.label}
                  </Button>
                ))}
              </div>
              <div className="flex items-center gap-1.5" role="group" aria-label="Cỡ cửa sổ nhỏ">
                <span className="mr-1 text-sm text-muted-foreground">Cỡ</span>
                {SIZES.map((s) => (
                  <Button
                    key={s.size}
                    variant="outline"
                    aria-pressed={size === s.size}
                    className={pill(size === s.size)}
                    disabled={disabled}
                    onClick={() => onChange({ size: s.size })}
                  >
                    {s.label}
                  </Button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
      {imageMode && chroma && (
        <p className="text-xs text-muted-foreground">Slide phải làm nền xanh lá. Phần xanh sẽ trong suốt, chữ đè lên camera.</p>
      )}
    </div>
  )
}
