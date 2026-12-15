// Trạng thái công khai cho máy xem: có hình chưa + chữ màn hình chờ.
import type { ServerToViewerMessage, StatusResponse } from '../../../shared/protocol'
import type { MediamtxService } from './mediamtxService'

export type ViewerState = Omit<Extract<ServerToViewerMessage, { type: 'state' }>, 'type'>

export function createStatusService({ mediamtx, standbyText }: { mediamtx: Pick<MediamtxService, 'getState'>; standbyText: string }) {
  return {
    /** GET /api/status */
    getStatus(): StatusResponse {
      return { streamOnline: mediamtx.getState().online, standbyText }
    },
    /** Gửi cho máy xem ngay khi kết nối WebSocket. */
    getViewerState(): ViewerState {
      return { streamOnline: mediamtx.getState().online, standbyText, ticker: null } // T6: chữ chạy đang hiện
    },
  }
}

export type StatusService = ReturnType<typeof createStatusService>
