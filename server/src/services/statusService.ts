// Trạng thái công khai cho máy xem: có hình chưa + chữ màn hình chờ.
import type { ServerToViewerMessage, StandbyView, StatusResponse, Ticker } from '../../../shared/protocol'
import type { MediamtxService } from './mediamtxService'

export type ViewerState = Omit<Extract<ServerToViewerMessage, { type: 'state' }>, 'type'>

interface StatusDeps {
  mediamtx: Pick<MediamtxService, 'getState'>
  /** Màn chờ TV (sửa ở thẻ "Màn chờ trên TV"). */
  getStandby: () => StandbyView
  /** Chữ chạy đang hiện (bản cho máy vừa vào: chạy 1 lượt). */
  getTicker: () => Ticker | null
  /** Bản phần mềm đang chạy (trang điều khiển chờ server bật lại sau khi cập nhật). */
  getVersion?: () => string | undefined
  /** OBS đang mở mà không nối được (obsStatus 'error'). */
  hasObsProblem?: () => boolean
}

export function createStatusService({ mediamtx, getStandby, getTicker, getVersion, hasObsProblem }: StatusDeps) {
  return {
    /** GET /api/status */
    getStatus(): StatusResponse {
      return {
        streamOnline: mediamtx.getState().online,
        standbyText: getStandby().look.text.text,
        version: getVersion?.(),
        obsProblem: hasObsProblem?.(),
      }
    },
    /** Gửi cho máy xem ngay khi kết nối WebSocket. */
    getViewerState(): ViewerState {
      const standby = getStandby()
      return {
        streamOnline: mediamtx.getState().online,
        standbyText: standby.look.text.text,
        standbyImage: standby.image,
        standby,
        ticker: getTicker(),
      }
    },
  }
}

export type StatusService = ReturnType<typeof createStatusService>
