import type { TransitionKind } from '@shared/protocol'
import { Button } from '@/components/ui/button'

const TRANSITIONS: Array<{ kind: TransitionKind; label: string }> = [
  { kind: 'fade', label: 'Mờ dần' },
  { kind: 'cut', label: 'Cắt ngay' },
]

/** Kiểu chuyển hình khi đổi cảnh và đổi nguồn (Daniel chốt 22/12: mặc định mờ dần, nằm trong Cài đặt cho gọn trang). */
export function TransitionField({ value, onChange }: { value: TransitionKind; onChange: (kind: TransitionKind) => void }) {
  return (
    <section className="space-y-2 rounded-lg border p-3">
      <p className="text-base font-semibold">Chuyển hình</p>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Kiểu chuyển hình">
        {TRANSITIONS.map((t) => (
          <Button
            key={t.kind}
            type="button"
            variant={value === t.kind ? 'default' : 'outline'}
            aria-pressed={value === t.kind}
            className="h-10"
            onClick={() => onChange(t.kind)}
          >
            {t.label}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Dùng khi bấm đổi cảnh hoặc đổi nguồn. Mờ dần: hình cũ tan sang hình mới trong 0,3 giây.</p>
    </section>
  )
}
