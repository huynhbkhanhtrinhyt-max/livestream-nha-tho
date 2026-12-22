import { Button } from '@/components/ui/button'

interface Props<T extends string> {
  label: string
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
}

/** 1 dòng chọn 1 trong vài nút: "Cỡ chữ [Nhỏ] [Vừa] [Lớn]". */
export function ChoiceRow<T extends string>({ label, value, options, onChange }: Props<T>) {
  return (
    <div className="space-y-1.5" role="group" aria-label={label}>
      <p className="text-sm font-medium">{label}</p>
      <div className="grid grid-cols-3 gap-2">
        {options.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant={option.value === value ? 'default' : 'outline'}
            aria-pressed={option.value === value}
            className="h-10 px-2"
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  )
}
