// Gom dữ liệu cho trang điều khiển. Phần nào chưa làm thì để giá trị "chưa có" và ghi task sẽ làm.
import type { Dashboard, ObsState, RestreamStatus } from '../../../shared/protocol'
import type { MediamtxService } from './mediamtxService'
import type { PresenceService } from './presenceService'

/** T5 (obsService) thay bằng trạng thái OBS thật. */
const OBS_NOT_CONNECTED: ObsState = {
  status: 'off',
  problem: null,
  streaming: false,
  startedAt: null,
  scenes: [],
  currentScene: null,
}

const stoppedRestream = (configured: boolean): RestreamStatus => ({
  configured,
  state: 'stopped',
  since: null,
  lastError: null,
})

export interface DashboardDeps {
  lanUrl: string
  mediamtx: Pick<MediamtxService, 'getState'>
  presence: Pick<PresenceService, 'list'>
  /** Có URL Facebook/YouTube trong .env chưa (KHÔNG đưa URL/stream key ra ngoài). */
  restreamConfigured: { facebook: boolean; youtube: boolean }
}

export function createDashboardService({ lanUrl, mediamtx, presence, restreamConfigured }: DashboardDeps) {
  return {
    build(): Dashboard {
      const media = mediamtx.getState()
      return {
        lanUrl,
        internet: 'unknown', // T8: internetService
        obs: OBS_NOT_CONNECTED,
        stream: {
          mediamtxUp: media.mediamtxUp,
          online: media.online,
          bitrateKbps: media.online ? media.bitrateKbps : 0,
          readers: media.readers,
        },
        viewers: presence.list(),
        restream: {
          // T8: restreamService
          facebook: stoppedRestream(restreamConfigured.facebook),
          youtube: stoppedRestream(restreamConfigured.youtube),
        },
        ticker: null, // T6: tickerService
      }
    },
  }
}

export type DashboardService = ReturnType<typeof createDashboardService>
