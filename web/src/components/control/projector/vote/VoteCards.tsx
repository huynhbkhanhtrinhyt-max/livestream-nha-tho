import { useEffect, useRef, useState } from 'react'
import { Minus, Pencil, X } from 'lucide-react'
import type { Candidate, VoteRow } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { REMOVE } from '../../sources/compact'
import { NameCard } from './NameCard'

const SIDE_BUTTON = 'size-10 rounded-none desk:h-8 desk:w-8'

interface Props {
  /** Theo thứ tự nhập, không đổi chỗ khi đổi hạng: đang đọc phiếu nhanh không bấm nhầm người (Daniel chốt 2/1/2027). */
  people: Candidate[]
  rows: VoteRow[]
  locked: boolean
  onVote: (id: string, by: 1 | -1) => void
  onRemove: (person: Candidate) => void
  onRename: (person: Candidate, name: string) => Promise<boolean>
  /** Đang mở thẻ điền tên người mới ở cuối danh sách. */
  adding: boolean
  onAdd: (names: string[]) => Promise<boolean>
  onAddClose: () => void
}

/** Bấm vào tên là +1 phiếu. [−], bút chì (sửa tên) và [✕] chỉ có ở đây, không có trên máy chiếu. */
export function VoteCards({ people, rows, locked, onVote, onRemove, onRename, adding, onAdd, onAddClose }: Props) {
  const [editing, setEditing] = useState<string | null>(null)
  const newCard = useRef<HTMLDivElement>(null)
  // Danh sách dài: thẻ điền tên luôn nằm trong tầm mắt, kể cả sau khi vừa thêm 1 người ở trên nó.
  useEffect(() => {
    if (adding) newCard.current?.scrollIntoView({ block: 'nearest' })
  }, [adding, people.length])
  const othersOf = (id: string) => people.filter((person) => person.id !== id).map(({ name }) => name)
  const rowOf = new Map(rows.map((row) => [row.id, row]))
  return (
    <div className="grid max-h-(--box) w-full grid-cols-1 gap-2 overflow-y-auto rounded-md border bg-muted/40 p-2 [--box:24rem] sm:grid-cols-2 md:[--box:max(14rem,calc(100svh-27.5rem))] 2xl:grid-cols-3" role="group" aria-label="Bấm vào tên để cộng phiếu">
      {people.map((person) => {
        const row = rowOf.get(person.id)
        if (editing === person.id && !locked) {
          return <NameCard key={person.id} initial={person.name} taken={othersOf(person.id)} onSave={([name]) => onRename(person, name)} onClose={() => setEditing(null)} />
        }
        return (
          <div key={person.id} className={cn('flex items-stretch overflow-hidden rounded-md border-2 bg-background', row?.result === 'elected' && 'border-amber-500', row?.result === 'tied' && 'border-dashed border-amber-500')}>
            <button
              type="button"
              disabled={locked}
              className="min-w-0 flex-1 px-3 py-2 text-left enabled:hover:bg-accent enabled:active:bg-green-600 enabled:active:text-white focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
              aria-label={`Cộng 1 phiếu cho ${person.name}, đang có ${person.votes} phiếu`}
              onClick={() => onVote(person.id, 1)}
            >
              <span className="block text-sm leading-snug font-semibold wrap-anywhere">{person.name}</span>
              <span className="text-xs tabular-nums opacity-75">
                <b className="text-lg">{person.votes}</b> phiếu · hạng {row?.rank}
                {row?.percent != null && ` · ${row.percent.toLocaleString('vi-VN')}%`}
                {row?.result === 'elected' && ' · Đắc cử'}
                {row?.result === 'tied' && ' · Bằng phiếu'}
              </span>
            </button>
            {!locked && (
              <div className="flex shrink-0 border-l">
                <Button variant="ghost" size="icon" className="h-auto w-10 rounded-none desk:w-9" disabled={person.votes === 0} aria-label={`Trừ 1 phiếu của ${person.name}`} title="Trừ 1 phiếu" onClick={() => onVote(person.id, -1)}>
                  <Minus />
                </Button>
                <div className="flex flex-col justify-center border-l">
                  <Button variant="ghost" size="icon" className={cn(SIDE_BUTTON, 'text-muted-foreground')} aria-label={`Sửa tên ${person.name}`} title="Sửa tên" onClick={() => setEditing(person.id)}>
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className={cn(SIDE_BUTTON, REMOVE)} aria-label={`Xoá tên ${person.name}`} title="Xoá tên" onClick={() => onRemove(person)}>
                    <X />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )
      })}
      {adding && (
        <div ref={newCard}>
          <NameCard taken={people.map(({ name }) => name)} onSave={onAdd} onClose={onAddClose} />
        </div>
      )}
    </div>
  )
}
