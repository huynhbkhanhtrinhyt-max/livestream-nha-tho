// Service đổi trạng thái → báo cho TV, trang điều khiển và các trang trong OBS qua WebSocket hub (tách khỏi liveServer.ts cho gọn).
import { log } from './lib/log'
import type { LiveServices } from './liveServices'
import type { Hub } from './ws/hub'

export function wireHubEvents(s: LiveServices, hub: Hub): void {
  s.mediamtx.onOnline((online) => {
    hub.broadcastViewers({ type: 'stream:status', online })
    log.info(online ? 'Có hình: TV các tầng bắt đầu phát' : 'Mất hình: TV chuyển về màn hình chờ')
  })
  s.mediamtx.onChange((next, previous) => {
    if (next.mediamtxUp !== previous.mediamtxUp) {
      if (next.mediamtxUp) log.info('Đã nối được MediaMTX')
      else log.warn('Không nối được MediaMTX (đã bật chưa?). TV sẽ không xem được.')
    }
    // Điện thoại vừa bắt đầu gửi hình: bảo đảm cảnh đang phát có nguồn của nó (sửa lỗi 22/12).
    void s.cameras.syncObs()
    hub.pushDashboard()
  })
  s.ticker.onChange((current) => {
    hub.broadcastViewers(current ? { type: 'ticker:show', ticker: current } : { type: 'ticker:hide' })
    hub.pushDashboard()
  })
  s.settings.onChange((change) => {
    // Sửa màn chờ: TV đang ở màn chờ thấy ngay. Đổi mật khẩu OBS: nối lại OBS bằng mật khẩu mới.
    if (change === 'standby') hub.broadcastViewers({ type: 'state', ...s.status.getViewerState() })
    if (change === 'obsPassword') void s.obs.reconnect()
    if (change === 'lightVideos') void s.applyLight()
    if (change === 'slideStyle') s.styleChanged()
    if (change === 'transition' && s.obs.getState().status === 'ready') void s.studio.applyTransition(s.settings.transition())
    hub.pushDashboard()
  })
  // Đổi nền / logo màn chờ: TV đang ở màn chờ đổi ngay. Tiến độ chuyển video chỉ trang điều khiển cần.
  s.standby.onChange((change) => {
    if (change === 'view') hub.broadcastViewers({ type: 'state', ...s.status.getViewerState() })
    hub.pushDashboard()
  })
  s.lyrics.onDisplay((display) => hub.broadcastOverlays({ type: 'lyrics', display }))
  s.lyrics.onChange(hub.pushDashboard)
  s.studio.onChange(hub.pushDashboard)
  s.cameras.onChange(hub.pushDashboard)
  s.cameras.onControlChange(() => {
    hub.broadcastOverlays({ type: 'cameras', rotations: s.cameras.rotations() })
    hub.pushDashboard()
  })
  s.restream.onChange(hub.pushDashboard)
  s.internet.onChange(hub.pushDashboard)
}
