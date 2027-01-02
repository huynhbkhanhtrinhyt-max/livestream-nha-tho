import { ArrowDown } from 'lucide-react'
import type { LyricsState } from '@shared/protocol'
import { StatusDot } from '../StatusDot'
import { LOCAL_NOTES_ID } from './LocalNotes'
import { describeLocal, localDevice } from './localText'

/** Dưới tên thẻ, kiểu "Máy này": phần mềm nào đang chiếu. Có việc cần làm thì thêm chữ dẫn tới câu báo ở cuối thẻ (màn thấp phải cuộn mới thấy). */
export function LocalStatus({ lyrics, voting }: { lyrics: LyricsState; /** Bảng bầu cử đang trên hình. */ voting: boolean }) {
  const { problem, freeshowFix, freeshowApi, front } = lyrics.local
  const device = localDevice(lyrics)
  const status = voting ? ({ tone: 'ok', text: 'Bảng bầu cử đang chiếu trên máy chính' } as const) : describeLocal(device, device?.app === 'freeshow' && front !== 'freeshow' && (freeshowFix || problem !== null))
  /** Chưa bật API thì khung chỉnh nằm ngay chỗ bảng slide, khỏi dẫn đường. */
  const notesBelow = problem !== null || (freeshowFix && freeshowApi !== 'off')

  return (
    <div className="flex flex-wrap items-center gap-x-3 text-sm font-medium text-foreground">
      <p className="flex min-w-0 items-start gap-2" role="status">
        <StatusDot tone={status.tone} className="mt-[5px]" /> <span className="min-w-0">{status.text}</span>
      </p>
      {notesBelow && (
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded-sm text-amber-700 underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:text-amber-400"
          onClick={() => document.getElementById(LOCAL_NOTES_ID)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
        >
          Xem cách chỉnh <ArrowDown className="size-3.5" />
        </button>
      )}
    </div>
  )
}
