import { useState } from 'react'
import { RotateCw } from 'lucide-react'
import { nextQuarterTurn, parseRotation } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { TOOL } from './compact'

interface Props {
  /** Tên nguồn (cho trình đọc màn hình). */
  name: string
  /** Góc đang xoay, 0–359. */
  rotation: number
  disabled: boolean
  onRotate: (degrees: number) => void
}

/** Xoay hình 1 nguồn (Daniel chốt 24/12): bấm ⟳ = thêm 90°, hoặc gõ số độ rồi Enter. */
export function RotateControl({ name, rotation, disabled, onRotate }: Props) {
  /** Đang gõ dở; null = hiện góc thật. */
  const [draft, setDraft] = useState<string | null>(null)
  const typed = draft === null ? rotation : parseRotation(draft)

  const commit = () => {
    if (draft === null) return
    setDraft(null)
    if (typed !== null && typed !== rotation) onRotate(typed)
  }

  return (
    <div className="flex shrink-0 items-center gap-1 desk:gap-0.5">
      <Button
        variant="outline"
        size="icon"
        className={TOOL}
        disabled={disabled}
        aria-label={`Xoay ${name} thêm 90 độ`}
        title="Xoay thêm 90°"
        onClick={() => onRotate(nextQuarterTurn(rotation))}
      >
        <RotateCw />
      </Button>
      {/* Máy tính: chưa xoay thì giấu ô số độ cho gọn, bấm ⟳ là hiện (Daniel chốt 29/12). */}
      <span className={cn('flex items-center gap-0.5', rotation === 0 && 'desk:hidden')}>
        <Input
          className="h-11 w-12 px-1.5 text-center text-base tabular-nums md:text-base desk:h-7 desk:w-10 desk:px-1 desk:text-xs"
          inputMode="numeric"
          maxLength={3}
          aria-label={`Số độ xoay của ${name}`}
          title="Gõ 0–359 rồi bấm Enter"
          aria-invalid={typed === null && draft !== ''}
          value={draft ?? String(rotation)}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
            if (event.key === 'Escape') setDraft(null)
          }}
        />
        <span aria-hidden className="text-base desk:text-xs">
          °
        </span>
      </span>
    </div>
  )
}
