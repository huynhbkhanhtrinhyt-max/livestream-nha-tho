import { LoaderCircle } from 'lucide-react'
import type { DeckPrepState } from '@shared/protocol'
import { describePrep } from './deckText'

/**
 * Các bài PowerPoint đang được mở sẵn ở phía sau (Daniel yêu cầu 30/12): vòng xoay + phần trăm, xong hết thì tự mất. Bấm chiếu bài chưa xong thì dòng này đổi
 * thành "xong sẽ tự chiếu" (`opening` = tên bài đó).
 */
export function DeckPrepBar({ prep, opening }: { prep: DeckPrepState | null; opening: string | null }) {
  if (!prep && !opening) return null
  return (
    <div className="w-full space-y-1" role="status">
      <p className="flex items-center gap-2 text-[13px] leading-snug font-medium">
        <LoaderCircle className="size-4 shrink-0 animate-spin text-amber-500" /> <span className="min-w-0 wrap-anywhere">{describePrep(prep, opening)}</span>
      </p>
      {prep && (
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Chuẩn bị PowerPoint" aria-valuemin={0} aria-valuemax={100} aria-valuenow={prep.percent}>
          <div className="h-full rounded-full bg-green-600 transition-[width] duration-500" style={{ width: `${prep.percent}%` }} />
        </div>
      )}
    </div>
  )
}
