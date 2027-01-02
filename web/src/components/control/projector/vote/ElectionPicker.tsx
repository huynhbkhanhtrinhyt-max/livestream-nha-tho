import { useState } from 'react'
import { Check, ChevronDown, Plus, Trash2 } from 'lucide-react'
import type { VoteAction, VoteState } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { ConfirmAction } from '../../ConfirmAction'
import { REMOVE } from '../../sources/compact'

/** Chọn, tạo, xoá cuộc bầu. Các cuộc cũ giữ lại để xem và xuất file. */
export function ElectionPicker({ votes, onAct }: { votes: VoteState; onAct: (action: VoteAction) => Promise<boolean> }) {
  const [open, setOpen] = useState(votes.elections.length === 0)
  const [title, setTitle] = useState('')
  const create = async () => {
    if (!title.trim() || !(await onAct({ do: 'create', title }))) return
    setTitle('')
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="h-10 min-w-0 flex-1 basis-36 justify-between text-base font-semibold desk:h-8 desk:text-sm" aria-label="Chọn hoặc tạo cuộc bầu">
          <span className="truncate">{votes.current?.title ?? 'Tạo cuộc bầu'}</span> <ChevronDown className="opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-80 space-y-2 p-2">
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            void create()
          }}
        >
          <Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} placeholder="Tên cuộc bầu mới, vd Ban Chấp sự 2027" className="h-10 text-base desk:text-sm" aria-label="Tên cuộc bầu mới" />
          <Button type="submit" className="h-10 shrink-0" disabled={!title.trim()}>
            <Plus /> Tạo
          </Button>
        </form>
        <div className="max-h-64 overflow-y-auto">
          {votes.elections.map(({ id, title: name }) => (
            <div key={id} className="flex items-center gap-1">
              <button
                type="button"
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-sm px-2 text-left text-sm font-medium hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                onClick={() => {
                  setOpen(false)
                  void onAct({ do: 'open', id })
                }}
              >
                <Check className={cn('size-4 shrink-0', id !== votes.current?.id && 'invisible')} /> <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
              </button>
              <ConfirmAction title={`Xoá "${name}"?`} description="Mất hết tên và số phiếu của cuộc bầu này, không lấy lại được. Cần giữ thì xuất file Excel trước." confirmLabel="Xoá cuộc bầu" destructive onConfirm={() => void onAct({ do: 'delete', id })}>
                <Button variant="ghost" size="icon" className={cn('size-10 desk:size-8', REMOVE)} aria-label={`Xoá cuộc bầu ${name}`} title="Xoá cuộc bầu">
                  <Trash2 />
                </Button>
              </ConfirmAction>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
