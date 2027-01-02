// Ghép các service vào khối Dashboard gửi cho màn hình điều khiển (tách khỏi liveServer.ts cho gọn, 1/1/2027).
import type { LiveRemote } from './liveRemote'
import type { LiveServices } from './liveServices'
import { createDashboardService } from './services/dashboardService'
import { createLyricsDelay } from './services/lyricsDelay'
import type { ObsAutoStart } from './services/obsAutoStart'
import type { VoteService } from './services/voteService'

export function createLiveDashboard(s: LiveServices, lanUrl: string, autoStart: Pick<ObsAutoStart, 'pending'>, remote: LiveRemote, votes: Pick<VoteService, 'getState'>) {
  const lyricsDelay = createLyricsDelay({ getLyrics: s.lyrics.getState, lagOf: s.freeshow.lagOf, getCameras: s.cameras.views })
  return createDashboardService({
    lanUrl,
    mediamtx: s.mediamtx,
    presence: s.presence,
    getObs: () => ({ ...s.obs.getState(), autoStart: autoStart.pending() }),
    getTicker: s.ticker.current,
    getInternet: s.internet.getState,
    getRestream: s.restream.getAll,
    getTickerPresets: s.settings.tickerPresets,
    getStandby: s.standby.getState,
    getControllers: s.lock.list,
    getLyrics: s.lyrics.getState,
    getLyricsDelay: lyricsDelay.get,
    getStudio: s.studio.getState,
    getSources: s.obsSources.getState,
    getCameraWindow: s.cameraWindow.getState,
    getMedia: s.media.list,
    getMediaStage: s.media.stage,
    getAutoOpenObs: s.settings.autoOpenObs,
    getLag: s.obsHealth.getLag,
    getRemoteView: remote.service.getState,
    getPower: s.power.get,
    getVotes: votes.getState,
  })
}
