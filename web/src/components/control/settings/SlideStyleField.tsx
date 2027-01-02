import type { MachinePower, SlideStyle } from '@shared/protocol'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { STYLE_HINT, STYLE_LABEL, STYLES } from '../projector/slideStyleText'

/** Kiểu chiếu PowerPoint (mặc định Nhẹ máy, Daniel chốt 2/1/2027; thẻ Thiết bị trình chiếu cũng có ô này). */
export function SlideStyleField({ value, machine, onChange }: { value: SlideStyle; machine: MachinePower | null; onChange: (style: SlideStyle) => void }) {
  return (
    <section className="rounded-lg border p-3">
      <div className="flex min-h-10 items-center gap-3">
        <span className="flex-1 text-base font-semibold">Kiểu chiếu PowerPoint</span>
        <Select value={value} onValueChange={(next) => onChange(next as SlideStyle)}>
          <SelectTrigger className="w-36 font-medium" aria-label="Kiểu chiếu PowerPoint">
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {STYLES.map((style) => (
              <SelectItem key={style} value={style} className="min-h-10">
                {STYLE_LABEL[style]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1 text-xs text-muted-foreground">
        <p>{STYLE_HINT[value]}</p>
        {machine && (
          <p>
            Máy chính: {machine.card ?? 'không có card màn hình'} · {machine.threads} luồng CPU · RAM {machine.ramGb} GB → Tự động là {machine.strong ? 'Đủ hiệu ứng' : 'Nhẹ máy'}
          </p>
        )}
      </div>
    </section>
  )
}
