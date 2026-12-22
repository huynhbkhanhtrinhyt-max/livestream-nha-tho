import { STANDBY_LINE_MAX, type StandbyLine, type StandbyLook } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ChoiceRow } from './ChoiceRow'
import { FileButton } from './FileButton'
import { ShowCheckbox } from './ShowCheckbox'

const CLOCKS = [
  { value: 'clock', label: 'Giờ hiện tại' },
  { value: 'countdown', label: 'Đếm ngược' },
  { value: 'off', label: 'Ẩn' },
] as const
const SIZES = [
  { value: 'small', label: 'Nhỏ' },
  { value: 'medium', label: 'Vừa' },
  { value: 'large', label: 'Lớn' },
] as const
const SNOWS = [
  { value: 'auto', label: 'Theo mùa' },
  { value: 'on', label: 'Luôn bật' },
  { value: 'off', label: 'Tắt' },
] as const

interface LineProps {
  label: string
  line: StandbyLine
  onChange: (line: StandbyLine) => void
}

function LineField({ label, line, onChange }: LineProps) {
  return (
    <div>
      <ShowCheckbox label={label} checked={line.show} onChange={(show) => onChange({ ...line, show })} />
      <Input
        aria-label={`Chữ của ${label}`}
        className="h-10"
        maxLength={STANDBY_LINE_MAX}
        disabled={!line.show}
        value={line.text}
        onChange={(e) => onChange({ ...line, text: e.target.value })}
      />
    </div>
  )
}

interface Props {
  look: StandbyLook
  onLook: (patch: Partial<StandbyLook>) => void
  hasCustomLogo: boolean
  onPickLogo: (file: File) => void
  onDefaultLogo: () => void
}

/** Logo, từng dòng chữ, đồng hồ, cỡ chữ, tuyết. Thứ tự từ trên xuống giống trên màn hình TV. */
export function LookFields({ look, onLook, hasCustomLogo, onPickLogo, onDefaultLogo }: Props) {
  return (
    <>
      <section className="space-y-2 rounded-lg border p-3">
        <p className="text-base font-semibold">Logo và chữ</p>
        <div className="flex flex-wrap items-center gap-2">
          <ShowCheckbox label="Logo" checked={look.showLogo} onChange={(showLogo) => onLook({ showLogo })} />
          {look.showLogo && <FileButton label="Đổi logo" accept="image/*" onPick={onPickLogo} />}
          {look.showLogo && hasCustomLogo && (
            <Button type="button" variant="ghost" className="h-10" onClick={onDefaultLogo}>
              Dùng logo nhà thờ
            </Button>
          )}
        </div>
        <LineField label="Lời chào (chữ to)" line={look.title} onChange={(title) => onLook({ title })} />
        <LineField label="Dòng phụ" line={look.text} onChange={(text) => onLook({ text })} />
        <LineField label="Dòng cuối" line={look.footer} onChange={(footer) => onLook({ footer })} />
        <ShowCheckbox label="Tên máy (vd Tầng 1)" checked={look.showTvName} onChange={(showTvName) => onLook({ showTvName })} />
        <ChoiceRow label="Cỡ chữ" value={look.size} options={SIZES} onChange={(size) => onLook({ size })} />
      </section>
      <section className="space-y-3 rounded-lg border p-3">
        <ChoiceRow label="Đồng hồ" value={look.clock} options={CLOCKS} onChange={(clock) => onLook({ clock })} />
        {look.clock === 'countdown' && (
          <div className="space-y-1">
            <label className="flex items-center gap-3 text-sm font-medium">
              Giờ bắt đầu
              <Input
                type="time"
                className="h-10 w-36"
                value={look.countdownTime}
                // Đang xoá dở thì trình duyệt trả chuỗi rỗng: giữ giờ cũ.
                onChange={(e) => e.target.value && onLook({ countdownTime: e.target.value.slice(0, 5) })}
              />
            </label>
            <p className="text-xs text-muted-foreground">Tới giờ thì TV tự hiện lại giờ hiện tại.</p>
          </div>
        )}
        <ChoiceRow label="Tuyết rơi" value={look.snow} options={SNOWS} onChange={(snow) => onLook({ snow })} />
      </section>
    </>
  )
}
