import type { ObsState, StreamStats } from '@shared/protocol'
import { describeBroadcast, type BroadcastView } from '@/components/control/broadcastView'
import { formatDuration, qualityFromBitrate, type Quality } from '@/lib/format'
import { useNow } from './useNow'

export interface BroadcastViewModel extends BroadcastView {
  /** Thời gian đã phát, vd "42:10" (chỉ có khi đang phát). */
  elapsed: string | null
  quality: Quality
}

/** Trạng thái phát sóng để hiện ra; tự cập nhật mỗi giây (đồng hồ phát, báo "chưa nhận được hình"). */
export function useBroadcastView(obs: ObsState, stream: StreamStats, autoOpenObs: boolean): BroadcastViewModel {
  const now = useNow(1000)
  const view = describeBroadcast(obs, stream, now, autoOpenObs)
  return {
    ...view,
    elapsed: view.live && obs.startedAt !== null ? formatDuration(now - obs.startedAt) : null,
    quality: qualityFromBitrate(stream.bitrateKbps),
  }
}
