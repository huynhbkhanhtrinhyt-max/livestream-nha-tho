import { LoaderCircle } from 'lucide-react'
import type { DeckPrepState, FreeshowPrepState } from '@shared/protocol'
import { describeFreeshowPrep, describePrep } from './deckText'

/** 1 dòng: vòng xoay + chữ, dưới là thanh xanh mỏng (`percent` null = chưa biết phần trăm). */
function PrepLine({ text, percent, label }: { text: string; percent: number | null; label: string }) {
  return (
    <div className="w-full space-y-1" role="status">
      <p className="flex items-center gap-2 text-[13px] leading-snug font-medium">
        <LoaderCircle className="size-4 shrink-0 animate-spin text-amber-500" /> <span className="min-w-0 wrap-anywhere">{text}</span>
      </p>
      {percent !== null && (
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <div className="h-full rounded-full bg-green-600 transition-[width] duration-500" style={{ width: `${percent}%` }} />
        </div>
      )}
    </div>
  )
}

/**
 * Các bài PowerPoint đang được mở sẵn ở phía sau (Daniel yêu cầu 30/12): vòng xoay + phần trăm, xong hết thì tự mất. Bấm chiếu bài chưa xong thì dòng này đổi
 * thành "xong sẽ tự chiếu" (`opening` = tên bài đó).
 */
export function DeckPrepBar({ prep, opening }: { prep: DeckPrepState | null; opening: string | null }) {
  if (!prep && !opening) return null
  return <PrepLine text={describePrep(prep, opening)} percent={prep?.percent ?? null} label="Chuẩn bị PowerPoint" />
}

/** Mục đang mở của FreeShow (Daniel chốt 31/12: giống hệt PowerPoint, 1 dòng theo mục đang mở). */
export function FreeshowPrepBar({ prep, part }: { prep: FreeshowPrepState; part: keyof FreeshowPrepState }) {
  const progress = prep[part]
  if (!progress) return null
  return <PrepLine text={describeFreeshowPrep(prep, part)} percent={progress.percent} label="Chuẩn bị FreeShow" />
}
