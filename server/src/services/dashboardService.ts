// Gom dữ liệu cho trang điều khiển từ các service (MediaMTX, OBS, thiết bị xem, chữ chạy, FB/YT, Internet,
// máy đang điều khiển, lời bài hát).
import type { CameraWindow, Controller, Dashboard, InternetState, LyricsDelay, LyricsState, MediaStage, MediaView, ObsSources, ObsState, Power, RemoteView, StandbyState, StreamLag, StudioState, Ticker, TickerPreset, VoteState } from '../../../shared/protocol'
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
  /** Màn chờ TV đang dùng. */
  getStandby: () => StandbyState
  /** Các máy đang điều khiển (không có token). */
  getControllers: () => Controller[]
  getLyrics: () => LyricsState
  /** Lời từ FreeShow về chậm + lý do (lyricsDelay). */
  getLyricsDelay: () => LyricsDelay | null
  getStudio: () => StudioState
  /** Nguồn của cảnh đang phát (thẻ Xem live). */
  getSources: () => ObsSources
  /** Cửa sổ nhỏ của camera / video khi slide toàn màn hình. */
  getCameraWindow: () => CameraWindow
  /** Ảnh / video đã thêm vào live. */
  getMedia: () => MediaView[]
  /** Chưa mở OBS: file đã để sẵn + file đang chọn làm hình nền. */
  getMediaStage: () => MediaStage
  getAutoOpenObs: () => boolean
  /** OBS đang bỏ khung hình (obsHealth); null = mượt. */
  getLag: () => StreamLag | null
  /** Link xem từ xa + người đang xem / đang chờ. */
  getRemoteView: () => RemoteView
  /** Sức máy chính (powerWatch). */
  getPower: () => Power
  getVotes: () => VoteState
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
          lag: deps.getLag(),
        },
        viewers: deps.presence.list(),
        viewersLost: deps.presence.lost(),
        restream: deps.getRestream(),
        ticker: deps.getTicker(),
        tickerPresets: deps.getTickerPresets(),
        standby: deps.getStandby(),
        controllers: deps.getControllers(),
        lyrics: deps.getLyrics(),
        lyricsDelay: deps.getLyricsDelay(),
        studio: deps.getStudio(),
        sources: deps.getSources(),
        cameraWindow: deps.getCameraWindow(),
        media: deps.getMedia(),
        mediaStage: deps.getMediaStage(),
        autoOpenObs: deps.getAutoOpenObs(),
        remoteView: deps.getRemoteView(),
        power: deps.getPower(),
        votes: deps.getVotes(),
      }
    },
  }
}

export type DashboardService = ReturnType<typeof createDashboardService>
