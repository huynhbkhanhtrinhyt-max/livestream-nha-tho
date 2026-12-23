import { Cable, Wifi } from 'lucide-react'
import type { SlideSource } from '@shared/protocol'
import { Button } from '@/components/ui/button'

const OPTIONS: Array<{ source: SlideSource; label: string; icon: typeof Cable }> = [
  { source: 'hdmi', label: 'Dây HDMI (OBS)', icon: Cable },
  { source: 'network', label: 'Mạng nội bộ', icon: Wifi },
]

/** Đầu thẻ Thiết bị trình chiếu (Daniel chốt 21/12): nhận slide qua dây HDMI vào OBS hay qua mạng nội bộ như trước. */
export function SlideSourceSwitch({ source, disabled, onChange }: { source: SlideSource; disabled: boolean; onChange: (source: SlideSource) => void }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">Nhận slide qua:</p>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Nhận slide qua">
        {OPTIONS.map(({ source: value, label, icon: Icon }) => (
          <Button
            key={value}
            variant={source === value ? 'default' : 'outline'}
            aria-pressed={source === value}
            className="h-auto min-h-11 px-2 py-1.5 text-sm leading-tight font-semibold whitespace-normal sm:text-base"
            disabled={disabled}
            onClick={() => value !== source && onChange(value)}
          >
            <Icon /> {label}
          </Button>
        ))}
      </div>
    </div>
  )
}
