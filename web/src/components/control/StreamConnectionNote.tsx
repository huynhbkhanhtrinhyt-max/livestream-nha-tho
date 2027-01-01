import type { ObsState, StreamStats } from '@shared/protocol'
import { useDelayedFlag } from '@/hooks/useDelayedFlag'
import { useNow } from '@/hooks/useNow'
import { useRunAction } from '@/hooks/useRunAction'
import { Button } from '@/components/ui/button'
import { controlService } from '@/services/serviceFactory'
import { ConnectionNote } from './ConnectionNote'
import { describeStreamNote, isStreamDropped, STREAM_LOST_AFTER_MS } from './streamNote'

/**
 * Dưới khung hình live: đỏ "Mất kết nối" khi OBS đang phát mà máy chủ không nhận được hình (liên tục 5 giây),
 * vàng "Kết nối kém" khi hình từ OBS về bị rơi gói, vàng "Hình đang giật" khi máy chính xử lý không kịp (kèm nút giảm
 * camera USB nếu do camera). Ổn thì không hiện gì.
 */
export function StreamConnectionNote({ obs, stream, className }: { obs: ObsState; stream: StreamStats; className?: string }) {
  const now = useNow(1000)
  const lost = useDelayedFlag(isStreamDropped(obs, stream), STREAM_LOST_AFTER_MS)
  const { busy, run } = useRunAction()
  const note = describeStreamNote(obs, stream, lost, now)
  if (!note) return null

  const lighten = () =>
    run('lighten', async () => void (await controlService.lightenCameras()), 'Đã giảm camera xuống 30 hình/giây. Chờ vài giây cho hình mượt lại.')

  return (
    <div className={className}>
      <ConnectionNote tone={note.tone}>{note.text}</ConnectionNote>
      {note.canLighten && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button className="h-10 desk:h-8" disabled={busy !== null} onClick={() => void lighten()}>
            {busy ? 'Đang giảm…' : 'Giảm camera xuống 30'}
          </Button>
          <span className="text-sm text-muted-foreground">Hình camera chớp khoảng 1–2 giây.</span>
        </div>
      )}
    </div>
  )
}
