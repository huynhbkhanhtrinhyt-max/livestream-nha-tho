// Gom dữ liệu cho trang điều khiển từ các service (MediaMTX, OBS, thiết bị xem, chữ chạy, FB/YT, Internet,
// máy đang điều khiển, lời bài hát).
import type { Controller, Dashboard, InternetState, LyricsState, ObsState, RecordState, StudioState, Ticker, TickerPreset } from '../../../shared/protocol'
import type { MediamtxService } from './mediamtxService'
import type { PresenceService } from './presenceService'
import { MEDIAMTX_PATHS } from '../config'

export interface DashboardDeps {
  lanUrl: string
  mediamtx: Pick<MediamtxService, 'getState'>
  presence: Pick<PresenceService, 'list' | 'lost'>
  getObs: () => ObsState
  getTicker: () => Ticker | null
  getInternet: () => InternetState
  /** Trạng thái FB/YT (đã che stream key; chỉ báo có cấu hình hay chưa). */
  getRestream: () => Dashboard['restream']
  getTickerPresets: () => TickerPreset[]
  getStandbyText: () => string
  /** Các máy đang điều khiển (không có token). */
  getControllers: () => Controller[]
  getLyrics: () => LyricsState
  getStudio: () => StudioState
  getRecord: () => RecordState
}

export function createDashboardService(deps: DashboardDeps) {
  return {
    build(): Dashboard {
      const media = deps.mediamtx.getState()
      return {
        lanUrl: deps.lanUrl,
        internet: deps.getInternet(),
        obs: deps.getObs(),
        stream: {
          mediamtxUp: media.mediamtxUp,
          online: media.online,
          bitrateKbps: media.online ? media.bitrateKbps : 0,
          readers: media.readers,
          weak: media.online && media.weakPaths.includes(MEDIAMTX_PATHS.live),
        },
        viewers: deps.presence.list(),
        viewersLost: deps.presence.lost(),
        restream: deps.getRestream(),
        ticker: deps.getTicker(),
        tickerPresets: deps.getTickerPresets(),
        standbyText: deps.getStandbyText(),
        controllers: deps.getControllers(),
        lyrics: deps.getLyrics(),
        studio: deps.getStudio(),
        record: deps.getRecord(),
      }
    },
  }
}

export type DashboardService = ReturnType<typeof createDashboardService>
