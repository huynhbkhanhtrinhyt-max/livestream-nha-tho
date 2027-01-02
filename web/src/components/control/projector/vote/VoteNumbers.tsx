import { useState } from 'react'
import type { Election, VoteAction } from '@shared/protocol'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const toNumber = (text: string): number | null => (Number(text) > 0 ? Math.min(Math.floor(Number(text)), 100_000) : null)

function NumberField({ label, value, disabled, onSave }: { label: string; value: number | null; disabled: boolean; onSave: (value: number | null) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const save = () => {
    if (draft !== null && toNumber(draft) !== value) onSave(toNumber(draft))
    setDraft(null)
  }
  return (
    <Label className="text-[13px] font-medium">
      {label}
      <Input
        type="number"
        inputMode="numeric"
        min={1}
        placeholder="–"
        className="h-10 w-20 text-base desk:h-8 desk:text-sm"
        disabled={disabled}
        value={draft ?? value ?? ''}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => event.key === 'Enter' && save()}
      />
    </Label>
  )
}

/** Số người cần bầu (để tô sáng lúc kết thúc) + số lá phiếu (để tính phần trăm). Cả hai bỏ trống được. */
export function VoteNumbers({ election, onAct }: { election: Election; onAct: (action: VoteAction) => Promise<boolean> }) {
  return (
    <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2">
      <NumberField key={`${election.id}-ghe`} label="Cần bầu" value={election.seats} disabled={election.finished} onSave={(seats) => void onAct({ do: 'edit', seats })} />
      <NumberField key={`${election.id}-phieu`} label="Số lá phiếu hợp lệ" value={election.ballots} disabled={election.finished} onSave={(ballots) => void onAct({ do: 'edit', ballots })} />
    </div>
  )
}
