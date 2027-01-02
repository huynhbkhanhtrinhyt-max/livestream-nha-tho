import { Minus, X } from 'lucide-react'
import type { Candidate, VoteRow } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { REMOVE } from '../../sources/compact'

interface Props {
  /** Theo thứ tự nhập, không đổi chỗ khi đổi hạng: đang đọc phiếu nhanh không bấm nhầm người (Daniel chốt 2/1/2027). */
  people: Candidate[]
  rows: VoteRow[]
  locked: boolean
  onVote: (id: string, by: 1 | -1) => void
  onRemove: (person: Candidate) => void
}

/** Bấm vào tên là +1 phiếu. [−] và [✕] chỉ có ở đây, không có trên máy chiếu. */
export function VoteCards({ people, rows, locked, onVote, onRemove }: Props) {
  const rowOf = new Map(rows.map((row) => [row.id, row]))
  return (
    <div className="grid max-h-(--box) w-full grid-cols-1 gap-2 overflow-y-auto rounded-md border bg-muted/40 p-2 [--box:24rem] min-[26rem]:grid-cols-2 md:[--box:max(14rem,calc(100svh-27.5rem))] 2xl:grid-cols-3" role="group" aria-label="Bấm vào tên để cộng phiếu">
      {people.map((person) => {
        const row = rowOf.get(person.id)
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
              <div className="flex flex-col justify-center border-l">
                <Button variant="ghost" size="icon" className="size-10 rounded-none desk:h-8 desk:w-9" disabled={person.votes === 0} aria-label={`Trừ 1 phiếu của ${person.name}`} title="Trừ 1 phiếu" onClick={() => onVote(person.id, -1)}>
                  <Minus />
                </Button>
                <Button variant="ghost" size="icon" className={cn('size-10 rounded-none desk:h-8 desk:w-9', REMOVE)} aria-label={`Xoá tên ${person.name}`} title="Xoá tên" onClick={() => onRemove(person)}>
                  <X />
                </Button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
