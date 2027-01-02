// Dashboard mẫu cho test của phần theo dõi: mọi thứ đang tốt, đang phát.
import { CAMERA_WINDOW_OFF, DEFAULT_HDMI_STATE, DEFAULT_LOCAL_STATE, DEFAULT_STANDBY_LOOK, EMPTY_MEDIA_STAGE, EMPTY_OBS_SOURCES, REMOTE_VIEW_OFF, type Dashboard, type TvPresence } from '../../../../shared/protocol'

const stopped = { configured: true, state: 'stopped' as const, since: null, lastError: null }

export const testViewer = (patch: Partial<TvPresence> = {}): TvPresence => ({
  tvId: 'tang-1',
  tvName: 'Tầng 1',
  device: { kind: 'samsung-tizen', label: 'Samsung TV', webrtc: true, hlsNative: false, mse: true, ua: 'x', screen: '1x1' },
  playback: 'webrtc',
  state: 'playing',
  quality: 'good',
  connectedAt: 1,
  ...patch,
})

export const testDashboard = (patch: Partial<Dashboard> = {}): Dashboard => ({
  lanUrl: 'http://192.168.1.10',
  internet: 'ok',
  obs: { status: 'ready', problem: null, streaming: true, startedAt: 1, scenes: ['Camera 1'], currentScene: 'Camera 1', autoStart: false, installed: true, hung: false },
  stream: { mediamtxUp: true, online: true, bitrateKbps: 3400, readers: 2, weak: false, lag: null },
  viewers: [testViewer()],
  viewersLost: [],
  restream: { facebook: stopped, youtube: stopped },
  ticker: null,
  tickerPresets: [],
  standby: { look: DEFAULT_STANDBY_LOOK, image: null, video: null, logo: null, job: { state: 'idle', percent: 0, error: null } },
  controllers: [],
  lyrics: { activeId: null, projectors: [], display: null, inObs: null, scanning: false, source: 'network', hdmi: DEFAULT_HDMI_STATE, local: DEFAULT_LOCAL_STATE },
  lyricsDelay: null,
  votes: { current: null, elections: [], canUndo: false, canRedo: false, showing: false },
  studio: { audio: [{ name: 'Mixer', volumeDb: 0, muted: false }], cameras: [] },
  sources: EMPTY_OBS_SOURCES,
  cameraWindow: CAMERA_WINDOW_OFF,
  media: [],
  mediaStage: EMPTY_MEDIA_STAGE,
  autoOpenObs: true,
  remoteView: REMOTE_VIEW_OFF,
  power: { level: 'ok', cpu: 10, ramUsedGb: 6, ramGb: 16 },
  ...patch,
})
