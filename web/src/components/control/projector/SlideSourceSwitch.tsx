import { Cable, MonitorPlay, Wifi } from 'lucide-react'
import type { SlideSource } from '@shared/protocol'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const OPTIONS: Array<{ source: SlideSource; label: string; icon: typeof Cable }> = [
  { source: 'local', label: 'Máy này', icon: MonitorPlay },
  { source: 'hdmi', label: 'Dây HDMI (OBS)', icon: Cable },
  { source: 'network', label: 'Mạng nội bộ', icon: Wifi },
]

/**
 * Góc thẻ Thiết bị trình chiếu: slide chiếu ngay trên máy chính (Daniel chốt 25/12), qua dây HDMI vào OBS (21/12) hay qua mạng nội bộ từ
 * laptop riêng. Mỗi buổi chỉ chọn 1 lần nên là ô chọn, nhường chỗ cho bảng slide (26/12). Giữ cả 3 kiểu: 1 máy mà treo là mất cả máy
 * chiếu lẫn live.
 */
export function SlideSourceSwitch({ source, disabled, onChange }: { source: SlideSource; disabled: boolean; onChange: (source: SlideSource) => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-sm text-muted-foreground sm:inline">Nhận slide qua:</span>
      <Select value={source} onValueChange={(value) => onChange(value as SlideSource)} disabled={disabled}>
        <SelectTrigger className="font-semibold data-[size=default]:h-10 desk:data-[size=default]:h-8" aria-label="Nhận slide qua">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {OPTIONS.map(({ source: value, label, icon: Icon }) => (
            <SelectItem key={value} value={value} className="min-h-10">
              <Icon /> {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
