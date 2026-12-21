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
  /** Ảnh nền màn chờ (null = nền mặc định). */
  getStandbyImage?: () => string | null
  /** Bản phần mềm đang chạy (trang điều khiển chờ server bật lại sau khi cập nhật). */
  getVersion?: () => string | undefined
}

export function createStatusService({ mediamtx, getStandbyText, getTicker, getStandbyImage, getVersion }: StatusDeps) {
  return {
    /** GET /api/status */
    getStatus(): StatusResponse {
      return { streamOnline: mediamtx.getState().online, standbyText: getStandbyText(), version: getVersion?.() }
    },
    /** Gửi cho máy xem ngay khi kết nối WebSocket. */
    getViewerState(): ViewerState {
      return {
        streamOnline: mediamtx.getState().online,
        standbyText: getStandbyText(),
        standbyImage: getStandbyImage?.() ?? null,
        ticker: getTicker(),
      }
    },
  }
}

export type StatusService = ReturnType<typeof createStatusService>
