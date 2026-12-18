import type { ObsState, StreamStats } from '@shared/protocol'
import { useDelayedFlag } from '@/hooks/useDelayedFlag'
import { useNow } from '@/hooks/useNow'
import { ConnectionNote } from './ConnectionNote'
import { describeStreamNote, isStreamDropped, STREAM_LOST_AFTER_MS } from './streamNote'

/**
 * Dưới khung hình live: đỏ "Mất kết nối" khi OBS đang phát mà máy chủ không nhận được hình (liên tục 5 giây),
 * vàng "Kết nối kém" khi hình từ OBS về bị rơi gói. Ổn thì không hiện gì.
 */
export function StreamConnectionNote({ obs, stream, className }: { obs: ObsState; stream: StreamStats; className?: string }) {
  const now = useNow(1000)
  const lost = useDelayedFlag(isStreamDropped(obs, stream), STREAM_LOST_AFTER_MS)
  const note = describeStreamNote(obs, stream, lost, now)
  if (!note) return null
  return (
    <ConnectionNote tone={note.tone} className={className}>
      {note.text}
    </ConnectionNote>
  )
}
