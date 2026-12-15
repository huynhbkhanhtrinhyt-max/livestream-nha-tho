// Trang xem nối server thật qua WebSocket (role=viewer). Cùng interface với mockViewerService.
import { serverToViewerSchema, type ClientMessage, type PlaybackMode, type PlayerState } from '@shared/protocol'
import { connectWs, type WsClient } from '@/lib/wsClient'
import type { ViewerService } from './types'

export const realViewerService: ViewerService = {
  connect(hello, onMessage) {
    let lastStatus: { playback: PlaybackMode; state: PlayerState } | null = null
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
      reportStatus(playback, state) {
        lastStatus = { playback, state }
        send({ type: 'viewer:status', playback, state })
      },
      close() {
        client.close()
      },
    }
  },
}
