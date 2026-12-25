import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import type { ProjectorSettings, ProjectorSettingsPatch } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { CORNERS, MODES, SIZES } from './projectorText'

interface Props {
  settings: ProjectorSettings
  disabled: boolean
  /** `done`: câu báo khi xong (toast). */
  onChange: (patch: ProjectorSettingsPatch, done?: string) => void
  /** Chỉ hiện khi Cửa sổ nhỏ / Toàn màn hình, ngay dưới các nút cách hiện (ô chọn nguồn HDMI). */
  children?: ReactNode
}

const pill = (on: boolean) => cn('h-9 px-3 text-sm', on && 'bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground dark:bg-primary dark:hover:bg-primary/90')

/**
 * Cách hiện của máy đang lên hình (mỗi máy nhớ riêng): Tắt · Lời tự động · Cửa sổ nhỏ · Toàn màn hình;
 * xoá nền xanh (khi hiện ảnh slide); vị trí + cỡ cửa sổ nhỏ. Giải thích từng cách nằm trong dấu ? của thẻ.
 */
export function ProjectorOptions({ settings, disabled, onChange, children }: Props) {
  const { mode, chroma, corner, size } = settings
  const imageMode = mode === 'window' || mode === 'full'

  return (
    <div className="space-y-3 rounded-md bg-muted/40 p-3">
      <p className="text-sm font-medium">Hiện lên hình:</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MODES.map((m) => (
          <Button
            key={m.mode}
            variant={mode === m.mode ? 'default' : 'outline'}
            aria-pressed={mode === m.mode}
            className={cn('h-11 text-base font-semibold', mode === m.mode && m.mode !== 'off' && 'bg-red-600 text-white hover:bg-red-700')}
            disabled={disabled}
            onClick={() => onChange({ mode: m.mode }, m.done)}
          >
            {m.label}
          </Button>
        ))}
      </div>

      {imageMode && children}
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
    </div>
  )
}
