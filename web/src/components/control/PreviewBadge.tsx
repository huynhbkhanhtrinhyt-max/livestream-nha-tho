import type { LyricsState } from '@shared/protocol'

interface Props {
  text: string
  lyrics: LyricsState
}

/** Nhãn góc khung Xem live: nói rõ "XEM TRƯỚC" để không lầm là đang lên sóng. Đang chiếu bảng bầu cử thì ghi ngắn lại cho khỏi đè tên cuộc bầu. */
export function PreviewBadge({ text, lyrics: { display } }: Props) {
  const voting = display?.kind === 'show' && display.slide.vote !== undefined
  return <span className="absolute top-2 left-2 rounded bg-black/75 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">{voting ? text.split(' · ')[0] : text}</span>
}
