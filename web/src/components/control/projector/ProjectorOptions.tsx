import type { ReactNode } from 'react'
import type { ProjectorSettings, ProjectorSettingsPatch } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { MODES } from './projectorText'
import { WindowPlacement } from './WindowPlacement'

interface Props {
  settings: ProjectorSettings
  disabled: boolean
  /** `done`: câu báo khi xong (toast). */
  onChange: (patch: ProjectorSettingsPatch, done?: string) => void
  /** Chỉ hiện khi Cửa sổ nhỏ / Toàn màn hình, ngay dưới các nút cách hiện (ô chọn nguồn HDMI). */
  children?: ReactNode
  /** Bảng bầu cử đang trên hình: nó luôn hiện, chỉ chọn được nhỏ hay phủ kín (2/1/2027). */
  voting?: boolean
  /** Nút thêm ở cuối hàng (kiểu chiếu PowerPoint). */
  end?: ReactNode
}

/**
 * Cách hiện của máy đang lên hình (mỗi máy nhớ riêng): Tắt · Lời tự động · Cửa sổ nhỏ · Toàn màn hình, gọn trong 1 hàng (Daniel chốt 26/12);
 * Cửa sổ nhỏ có thêm nút chọn vị trí + cỡ. Giải thích từng cách nằm trong dấu ? của thẻ.
 */
export function ProjectorOptions({ settings, disabled, onChange, children, end, voting = false }: Props) {
  const mode = voting && settings.mode !== 'window' ? 'full' : settings.mode
  const modes = voting ? MODES.filter((m) => m.mode === 'window' || m.mode === 'full') : MODES

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" role="group" aria-label="Hiện lên hình">
        {modes.map((m) => (
          <Button
            key={m.mode}
            variant={mode === m.mode ? 'default' : 'outline'}
            aria-pressed={mode === m.mode}
            className={cn('h-10 desk:h-8 px-3 font-semibold', mode === m.mode && m.mode !== 'off' && 'bg-red-600 text-white hover:bg-red-700')}
            disabled={disabled}
            onClick={() => onChange({ mode: m.mode }, m.done)}
          >
            {m.label}
          </Button>
        ))}
        {mode === 'window' && <WindowPlacement settings={settings} disabled={disabled} onChange={onChange} />}
        {end}
      </div>
      {(mode === 'window' || mode === 'full') && children}
    </div>
  )
}
