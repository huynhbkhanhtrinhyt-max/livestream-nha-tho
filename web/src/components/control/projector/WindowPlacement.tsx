import { ChevronDown } from 'lucide-react'
import type { ProjectorSettings, ProjectorSettingsPatch } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { CORNERS, SIZES } from './projectorText'

interface Props {
  settings: Pick<ProjectorSettings, 'corner' | 'size'>
  disabled: boolean
  onChange: (patch: Pick<ProjectorSettingsPatch, 'corner' | 'size'>) => void
  className?: string
}

/** Vị trí + cỡ của Cửa sổ nhỏ (slide, và camera / video khi slide toàn màn hình), gom vào 1 nút (Daniel chốt 26/12). Chọn xong vẫn mở để thử tiếp chỗ khác trong lúc nhìn khung Xem live. */
export function WindowPlacement({ settings: { corner, size }, disabled, onChange, className }: Props) {
  const place = CORNERS.find((c) => c.corner === corner)?.label
  const scale = SIZES.find((s) => s.size === size)?.label

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className={cn('h-10 desk:h-8 justify-between font-semibold max-sm:col-span-2', className)} aria-label={`Cửa sổ nhỏ nằm ${place}, cỡ ${scale}. Bấm để đổi`}>
          {place} · {scale} <ChevronDown className="opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 space-y-3 p-3">
        {/* 4 nút xếp đúng như 4 góc của hình. */}
        <div className="space-y-1.5" role="group" aria-label="Vị trí cửa sổ nhỏ">
          <p className="text-sm text-muted-foreground">Vị trí</p>
          <div className="grid grid-cols-2 gap-2">
            {CORNERS.map((c) => (
              <Button key={c.corner} variant={corner === c.corner ? 'default' : 'outline'} aria-pressed={corner === c.corner} className="h-10 desk:h-8" disabled={disabled} onClick={() => onChange({ corner: c.corner })}>
                {c.label}
              </Button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5" role="group" aria-label="Cỡ cửa sổ nhỏ">
          <p className="text-sm text-muted-foreground">Cỡ</p>
          <div className="grid grid-cols-3 gap-2">
            {SIZES.map((s) => (
              <Button key={s.size} variant={size === s.size ? 'default' : 'outline'} aria-pressed={size === s.size} className="h-10 desk:h-8" disabled={disabled} onClick={() => onChange({ size: s.size })}>
                {s.label}
              </Button>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
