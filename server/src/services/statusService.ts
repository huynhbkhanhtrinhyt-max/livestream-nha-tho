// Trạng thái công khai cho máy xem: có hình chưa + chữ màn hình chờ.
import type { ServerToViewerMessage, StatusResponse, Ticker } from '../../../shared/protocol'
import type { MediamtxService } from './mediamtxService'

export type ViewerState = Omit<Extract<ServerToViewerMessage, { type: 'state' }>, 'type'>

interface StatusDeps {
  mediamtx: Pick<MediamtxService, 'getState'>
  /** Chữ dòng dưới màn chờ (đổi được trên web: Cài đặt). */
  getStandbyText: () => string
  /** Chữ chạy đang hiện (bản cho máy vừa vào: chạy 1 lượt). */
  getTicker: () => Ticker | null
}

export function createStatusService({ mediamtx, getStandbyText, getTicker }: StatusDeps) {
  return {
    /** GET /api/status */
    getStatus(): StatusResponse {
      return { streamOnline: mediamtx.getState().online, standbyText: getStandbyText() }
    },
    /** Gửi cho máy xem ngay khi kết nối WebSocket. */
    getViewerState(): ViewerState {
      return { streamOnline: mediamtx.getState().online, standbyText: getStandbyText(), ticker: getTicker() }
    },
  }
}

export type StatusService = ReturnType<typeof createStatusService>
