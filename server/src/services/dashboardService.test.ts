import { describe, expect, it } from 'vitest'
import { DEFAULT_HDMI_STATE, DEFAULT_LOCAL_STATE, DEFAULT_STANDBY_LOOK, EMPTY_MEDIA_STAGE, CAMERA_WINDOW_OFF, EMPTY_OBS_SOURCES, REMOTE_VIEW_OFF, dashboardSchema, type ObsState, type RestreamStatus } from '../../../shared/protocol'
import { createDashboardService } from './dashboardService'
import type { MediamtxState } from './mediamtxService'
import { createPresenceService } from './presenceService'

const media = (patch: Partial<MediamtxState>): MediamtxState => ({
  mediamtxUp: true,
  online: false,
  aacReady: false,
  bitrateKbps: 0,
  readers: 0,
  weakPaths: [],
  onlinePaths: [],
  ...patch,
})

const OBS: ObsState = { status: 'ready', problem: null, streaming: true, startedAt: 1, scenes: ['Camera 1'], currentScene: 'Camera 1', autoStart: false, installed: true, hung: false }
const restream = (configured: boolean): RestreamStatus => ({ configured, state: 'stopped', since: null, lastError: null })
const sources = (configured: { facebook: boolean; youtube: boolean }) => ({
  getObs: () => OBS,
  getTicker: () => null,
  getInternet: () => 'ok' as const,
  getRestream: () => ({ facebook: restream(configured.facebook), youtube: restream(configured.youtube) }),
  getTickerPresets: () => [{ id: 'a', text: 'Chương trình sẽ bắt đầu sau 15 phút nữa' }],
  getStandby: () => ({ look: DEFAULT_STANDBY_LOOK, image: null, video: null, logo: null, job: { state: 'idle' as const, percent: 0, error: null } }),
  getControllers: () => [{ id: 'id-1', deviceName: 'Máy chính', isMainPc: true, since: 1 }],
  getLyrics: () => ({ activeId: null, projectors: [], display: null, inObs: null, scanning: false, source: 'network' as const, hdmi: DEFAULT_HDMI_STATE, local: DEFAULT_LOCAL_STATE }),
  getStudio: () => ({ audio: [], cameras: [] }),
  getSources: () => EMPTY_OBS_SOURCES,
  getCameraWindow: () => CAMERA_WINDOW_OFF,
  getMedia: () => [],
  getMediaStage: () => EMPTY_MEDIA_STAGE,
  getAutoOpenObs: () => true,
  getLyricsDelay: () => null,
  getLag: () => null,
  getRemoteView: () => REMOTE_VIEW_OFF,
  getVotes: () => ({ current: null, elections: [], canUndo: false, canRedo: false, showing: false }),
  getPower: () => ({ level: 'ok' as const, cpu: 12, ramUsedGb: 7.5, ramGb: 16 }),
})

describe('dashboardService', () => {
  it('dựng dashboard hợp lệ theo protocol, có link xem live', () => {
    const presence = createPresenceService(() => 1)
    presence.join('c', {
      tvId: 'tang-1',
      tvName: 'Tầng 1',
      device: { kind: 'desktop', label: 'Máy tính', webrtc: true, hlsNative: false, mse: true, ua: 'x', screen: '1x1' },
    })
    const service = createDashboardService({
      lanUrl: 'http://192.168.1.10',
      mediamtx: { getState: () => media({ online: true, bitrateKbps: 3400, readers: 2, weakPaths: ['live', 'cam1'] }) },
      presence,
      ...sources({ facebook: true, youtube: false }),
    })
    const dashboard = service.build()
    expect(dashboardSchema.safeParse(dashboard).success).toBe(true)
    expect(dashboard.lanUrl).toBe('http://192.168.1.10')
    expect(dashboard.stream).toEqual({ mediamtxUp: true, online: true, bitrateKbps: 3400, readers: 2, weak: true, lag: null })
    expect(dashboard.viewers.map((v) => v.tvName)).toEqual(['Tầng 1'])
    expect(dashboard.restream.facebook).toMatchObject({ configured: true, state: 'stopped' })
    expect(dashboard.restream.youtube.configured).toBe(false)
    expect(dashboard.obs).toEqual(OBS)
    expect(dashboard.internet).toBe('ok')
  })

  it('không có hình thì bitrate = 0', () => {
    const service = createDashboardService({
      lanUrl: 'http://localhost',
      mediamtx: { getState: () => media({ online: false, bitrateKbps: 999 }) },
      presence: createPresenceService(),
      ...sources({ facebook: false, youtube: false }),
    })
    expect(service.build().stream.bitrateKbps).toBe(0)
  })
})
