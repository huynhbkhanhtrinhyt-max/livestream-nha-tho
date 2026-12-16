// Trang /loi-bai-hat (Browser Source trong OBS) nối server qua WebSocket role=overlay: chỉ nhận thứ cần vẽ lên hình.
import { serverToOverlaySchema } from '@shared/protocol'
import { connectWs } from '@/lib/wsClient'
import type { OverlayService } from './types'

export const realOverlayService: OverlayService = {
  subscribeDisplay(onDisplay) {
    const client = connectWs({
      query: { role: 'overlay' },
      schema: serverToOverlaySchema,
      onMessage: (message) => onDisplay(message.display),
      // Mất kết nối (server tắt/bật lại): ẩn hết cho tới khi nối lại được.
      onClose: () => onDisplay(null),
    })
    return () => client.close()
  },
}
