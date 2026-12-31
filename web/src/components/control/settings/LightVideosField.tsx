import type { MachinePower } from '@shared/protocol'
import { Button } from '@/components/ui/button'

const CHOICES = [
  { on: true, label: 'Bật' },
  { on: false, label: 'Tắt' },
]
const LEVEL = { 720: 'HD (720p)', 1080: 'Full HD (1080p)' } as const

/** Tự giảm video nặng cho máy chạy mượt (Daniel yêu cầu 31/12: xem cấu hình máy rồi giảm, có nút bật / tắt; mặc định Bật). */
export function LightVideosField({ value, machine, onChange }: { value: boolean; machine: MachinePower | null; onChange: (on: boolean) => void }) {
  return (
    <section className="space-y-2 rounded-lg border p-3">
      <p className="text-base font-semibold">Tự giảm video nặng cho máy mượt</p>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tự giảm video nặng cho máy mượt">
        {CHOICES.map(({ on, label }) => (
          <Button key={label} type="button" variant={value === on ? 'default' : 'outline'} aria-pressed={value === on} className="h-10" onClick={() => onChange(on)}>
            {label}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {value
          ? `Nên để Bật. Video 4K, 2K tự có thêm bản ${LEVEL[machine?.videoHeight ?? 1080]} để chiếu, file gốc giữ nguyên. TV chỉ nhận Full HD nên không mờ đi.`
          : 'Luôn chiếu file gốc. Video 4K có thể bị giật, chạy chậm. Đang phát thì có tác dụng từ lần thêm video sau.'}
      </p>
      {machine && (
        <p className="text-xs text-muted-foreground">
          Máy chính: {machine.card ?? 'không có card màn hình'} · {machine.threads} luồng CPU · RAM {machine.ramGb} GB
        </p>
      )}
    </section>
  )
}
