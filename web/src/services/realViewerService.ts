// Trang xem nối server thật qua WebSocket (role=viewer). Cùng interface với mockViewerService.
import {
  serverToViewerSchema,
  type ClientMessage,
  type PlaybackMode,
  type PlayerState,
  type StreamVariant,
  type ViewerQuality,
} from '@shared/protocol'
import { connectWs, type WsClient } from '@/lib/wsClient'
import type { ViewerService } from './types'

export const realViewerService: ViewerService = {
  connect(hello, onMessage) {
    let lastStatus: { playback: PlaybackMode; state: PlayerState; quality: ViewerQuality | null; variant: StreamVariant; delayMs: number | null } | null = null
    const send = (message: ClientMessage) => client.send(message)

    // Mỗi lần nối (kể cả nối lại sau khi mất wifi): chào lại rồi báo trạng thái gần nhất,
    // để trang điều khiển thấy lại máy này ngay.
    const client: WsClient = connectWs({
      query: { role: 'viewer' },
      schema: serverToViewerSchema,
      onMessage,
      onOpen: () => {
        send({ type: 'viewer:hello', ...hello })
        if (lastStatus) send({ type: 'viewer:status', ...lastStatus })
      },
    })

    return {
      reportStatus(playback, state, quality, variant, delayMs) {
        lastStatus = { playback, state, quality, variant, delayMs }
        send({ type: 'viewer:status', ...lastStatus })
      },
      close() {
        client.close()
      },
    }
  },
}
