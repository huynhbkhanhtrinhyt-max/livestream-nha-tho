// Hình OBS cho khung Xem live (chưa phát: mọi máy điều khiển; đang phát: máy chính, Daniel yêu cầu 24/12 "không có độ trễ"): có
// trang mở (WebSocket role=preview) thì bắt đầu chụp, đóng hết thì thôi. Đang phát mà OBS hụt hình thì ngừng chụp ngay.
import type { ObsPreviewService } from '../services/obsPreview'
import type { Hub } from './hub'

export function startPreviewPush(hub: Pick<Hub, 'previews' | 'onPreviewOpen'>, preview: ObsPreviewService, isStrained: () => boolean): void {
  const { count, push, refuse } = hub.previews
  hub.onPreviewOpen(() => {
    if (isStrained()) refuse()
    else void preview.run(() => count() > 0, (frame, changed) => (isStrained() ? refuse() : push(frame, changed)))
  })
}
