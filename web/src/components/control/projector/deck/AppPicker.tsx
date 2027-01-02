import { useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import type { ProjectorApp } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { APP_LABEL } from '../projectorText'

/** Bảng slide có thêm mục Bầu cử (2/1/2027), không phải phần mềm trình chiếu. */
export type DeckApp = ProjectorApp | 'vote'
const APPS: DeckApp[] = ['powerpoint', 'freeshow', 'vote']
const LABEL: Record<DeckApp, string> = { ...APP_LABEL, vote: 'Bầu cử' }

interface Props {
  app: DeckApp
  /** Phần mềm đang có slide trên máy chiếu. */
  front: DeckApp | null
  onPick: (app: DeckApp) => void
}

/** Xem bài của phần mềm nào: gom vào 1 nút (Daniel chốt 29/12). Chấm đỏ = phần mềm này đang chiếu. Chọn ở đây chưa chiếu gì. */
export function AppPicker({ app, front, onPick }: Props) {
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="secondary" className="h-10 desk:h-8 border px-3 font-semibold max-sm:w-full max-sm:justify-between" aria-label={`Đang xem ${LABEL[app]}. Bấm để đổi`}>
          <span className="flex items-center gap-2">
            {LABEL[app]}
            {app === front && <span className="size-2 rounded-full bg-red-600" title="Đang chiếu" />}
          </span>
          <ChevronDown className="opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-1">
        {APPS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === app}
            className="flex min-h-11 w-full items-center gap-2 rounded-sm px-2 text-left text-sm font-medium hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
            onClick={() => {
              setOpen(false)
              onPick(value)
            }}
          >
            <Check className={cn('size-4 shrink-0', value !== app && 'invisible')} />
            <span className="flex-1">{LABEL[value]}</span>
            {value === front && (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400">
                <span className="size-2 rounded-full bg-red-600" /> Đang chiếu
              </span>
            )}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  )
}
