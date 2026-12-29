import { Button } from '@/components/ui/button'

const CHOICES = [
  { on: true, label: 'Bật' },
  { on: false, label: 'Tắt' },
]

/** Bật phần mềm là mở OBS luôn hay chờ tới lúc phát (Daniel chốt 29/12: mặc định Bật, mỗi máy tự chọn). */
export function AutoOpenObsField({ value, onChange }: { value: boolean; onChange: (on: boolean) => void }) {
  return (
    <section className="space-y-2 rounded-lg border p-3">
      <p className="text-base font-semibold">Tự mở OBS khi bật phần mềm</p>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tự mở OBS khi bật phần mềm">
        {CHOICES.map(({ on, label }) => (
          <Button key={label} type="button" variant={value === on ? 'default' : 'outline'} aria-pressed={value === on} className="h-10" onClick={() => onChange(on)}>
            {label}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {value
          ? 'Nên để Bật ở máy phát live: thấy lỗi camera, tiếng trước giờ lễ.'
          : 'Nhẹ máy, vào chỉ xem slide và ảnh / video. Bấm phát thì OBS tự mở, chờ thêm khoảng 15 giây. Có tác dụng từ lần bật sau.'}
      </p>
    </section>
  )
}
