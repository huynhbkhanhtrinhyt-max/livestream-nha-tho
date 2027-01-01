import { useId, type ReactNode } from 'react'
import { Switch } from '@/components/ui/switch'

interface Props {
  title: string
  value: boolean
  onChange: (on: boolean) => void
  /** Câu giải thích bên dưới. */
  children: ReactNode
}

/** 1 mục Bật / Tắt trong Cài đặt: công tắc gạt bên phải (Daniel yêu cầu 1/1/2027, thay 2 nút to). Bấm vào tên cũng gạt được. */
export function SwitchField({ title, value, onChange, children }: Props) {
  const id = useId()
  return (
    <section className="rounded-lg border p-3">
      <div className="flex min-h-10 items-center gap-3">
        <label htmlFor={id} className="flex-1 cursor-pointer text-base font-semibold">
          {title}
        </label>
        <span className="text-sm text-muted-foreground" aria-hidden>
          {value ? 'Bật' : 'Tắt'}
        </span>
        <Switch id={id} checked={value} onCheckedChange={onChange} />
      </div>
      <div className="space-y-1 text-xs text-muted-foreground">{children}</div>
    </section>
  )
}
