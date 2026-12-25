import { Cable, MonitorPlay, Wifi } from 'lucide-react'
import type { SlideSource } from '@shared/protocol'
import { Button } from '@/components/ui/button'

const OPTIONS: Array<{ source: SlideSource; label: string; /** Chỉ hiện trên màn hình rộng. */ more?: string; icon: typeof Cable }> = [
  { source: 'local', label: 'Máy này', icon: MonitorPlay },
  { source: 'hdmi', label: 'Dây HDMI', more: ' (OBS)', icon: Cable },
  { source: 'network', label: 'Mạng nội bộ', icon: Wifi },
]

/**
 * Đầu thẻ Thiết bị trình chiếu: slide chiếu ngay trên máy chính (Daniel chốt 25/12), qua dây HDMI vào OBS (21/12) hay qua mạng
 * nội bộ từ laptop riêng. Giữ cả 3 kiểu: 1 máy mà treo là mất cả máy chiếu lẫn live.
 */
export function SlideSourceSwitch({ source, disabled, onChange }: { source: SlideSource; disabled: boolean; onChange: (source: SlideSource) => void }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">Nhận slide qua:</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Nhận slide qua">
        {OPTIONS.map(({ source: value, label, more, icon: Icon }) => (
          <Button
            key={value}
            variant={source === value ? 'default' : 'outline'}
            aria-pressed={source === value}
            className="h-auto min-h-11 px-1 py-1.5 text-sm leading-tight font-semibold max-sm:flex-col max-sm:gap-1 sm:px-2 sm:text-base"
            disabled={disabled}
            onClick={() => value !== source && onChange(value)}
          >
            <Icon />
            <span>
              {label}
              {more && <span className="max-sm:sr-only">{more}</span>}
            </span>
          </Button>
        ))}
      </div>
    </div>
  )
}
