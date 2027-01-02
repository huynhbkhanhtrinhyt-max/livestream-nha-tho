// Dữ liệu giả cho trang điều khiển (ID tĩnh để dễ debug). Xem .claude/rules/mock-strategy.md
import {
  DEFAULT_STANDBY_LOOK,
  DEFAULT_TICKER_PRESETS,
  CAMERA_WINDOW_OFF, EMPTY_MEDIA_STAGE,
  REMOTE_VIEW_OFF,
  type Dashboard,
  type DeviceInfo,
  type ObsState,
  type StandbyState,
  type TvPresence,
} from '@shared/protocol'
import { initialMockLyrics } from './lyricsMock'
import { initialMockMedia } from './mediaMock'
import { initialMockSources } from './sourcesMock'
import { initialMockStudio, mockLyricsDelay } from './studioMock'
import { mockVoteBook } from './votesMock'
import { MOCK_OBS_PROBLEM, type MockObsScenario, type MockScenario } from './scenario'

export const MOCK_LAN_URL = 'http://192.168.1.10'
export const MOCK_STANDBY: StandbyState = {
  look: { ...DEFAULT_STANDBY_LOOK, text: { show: true, text: 'Chương trình sẽ bắt đầu lúc 19:00' } },
  image: null,
  video: null,
  logo: null,
  job: { state: 'idle', percent: 0, error: null },
}
export const MOCK_SCENES = ['Màn chờ', 'Camera 1', 'Camera 2']

/** Cảnh của OBS giả. ?camera=… không thêm cảnh (từ 22/12 điện thoại là 1 nguồn trong cảnh đang phát, xem sourcesMock). */
export const mockScenes = (): string[] => MOCK_SCENES

const device = (kind: DeviceInfo['kind'], label: string, webrtc = true): DeviceInfo => ({
  kind,
  label,
  webrtc,
  hlsNative: !webrtc,
  mse: true,
  ua: `Mock UA (${label})`,
  screen: '1920x1080',
})

/** 18:30 hôm nay, dùng làm mốc thời gian tĩnh cho dữ liệu giả. */
export function todayAt(hour: number, minute: number): number {
  const d = new Date()
  d.setHours(hour, minute, 0, 0)
  return d.getTime()
}

export const MOCK_VIEWERS: TvPresence[] = [
  { connId: 'mock-tang-1', tvId: 'tang-1', tvName: 'Tầng 1', device: device('samsung-tizen', 'Samsung TV'), playback: 'webrtc', state: 'playing', quality: 'good', delayMs: 320, connectedAt: todayAt(18, 41) },
  { connId: 'mock-tang-2', tvId: 'tang-2', tvName: 'Tầng 2', device: device('desktop', 'Laptop'), playback: 'webrtc', state: 'playing', quality: 'good', delayMs: 210, connectedAt: todayAt(18, 42) },
  { connId: 'mock-tang-3', tvId: 'tang-3', tvName: 'Tầng 3', device: device('lg-webos', 'LG TV', false), playback: 'hls', state: 'playing', quality: 'good', delayMs: 12_350, connectedAt: todayAt(18, 44) },
  { connId: 'mock-ngoai-troi', tvId: 'ngoai-troi', tvName: 'Ngoài trời', device: device('android-tv', 'Android TV'), playback: 'webrtc', state: 'playing', quality: 'good', delayMs: 1480, connectedAt: todayAt(18, 47) },
  // Điện thoại tự xem bản nhẹ 480p (22/12): "· Bản nhẹ" cạnh tên máy
  { connId: 'mock-dt-kiem-tra', tvId: 'dt-kiem-tra', tvName: 'Điện thoại kiểm tra', device: device('mobile', 'Điện thoại'), playback: 'webrtc', state: 'playing', quality: 'good', delayMs: 180, variant: 'low', connectedAt: todayAt(18, 48) },
  // Đang kết nối: KHÔNG được hiện trong "Thiết bị xem live"
  { connId: 'mock-tang-4', tvId: 'tang-4', tvName: 'Tầng 4', device: device('samsung-tizen', 'Samsung TV'), playback: 'webrtc', state: 'connecting', quality: null, connectedAt: todayAt(18, 50) },
]

function initialObs(s: MockObsScenario): ObsState {
  const status = s === 'missing' ? 'off' : s === 'hung' ? 'error' : s === 'off' || s === 'starting' || s === 'error' ? s : 'ready'
  const scenes = status === 'ready' && s !== 'noscene' ? mockScenes() : []
  return {
    status,
    problem: s === 'error' ? MOCK_OBS_PROBLEM : s === 'hung' ? 'OBS không trả lời (có thể bị treo). Bấm Mở lại OBS.' : null,
    streaming: false,
    startedAt: null,
    scenes,
    currentScene: scenes[0] ?? null,
    autoStart: false, installed: s !== 'missing', hung: s === 'hung',
  }
}

/** Máy đang mở trang + 1 điện thoại cùng điều khiển (nhiều máy cùng lúc). */
function initialControllers(me: { sessionId: string; isMainPc: boolean }): Dashboard['controllers'] {
  return [
    { id: me.sessionId, deviceName: me.isMainPc ? 'Máy chính' : 'Điện thoại này', isMainPc: me.isMainPc, since: todayAt(18, 25) },
    { id: 'mock-dien-thoai', deviceName: 'Điện thoại Android', isMainPc: false, since: todayAt(18, 30) },
  ]
}

/** ?viewer=weak: 2 máy xem mạng yếu. ?viewer=lost: thêm 1 máy vừa mất kết nối (server bỏ khỏi danh sách sau 1 phút). */
function scenarioViewers(s: MockScenario): TvPresence[] {
  if (s.noViewers) return []
  if (s.viewer !== 'weak') return MOCK_VIEWERS
  return MOCK_VIEWERS.map((v) => (v.tvId === 'tang-3' || v.tvId === 'ngoai-troi' ? { ...v, quality: 'weak' } : v))
}

function initialRestream(s: MockScenario): Dashboard['restream'] {
  const idle = { state: 'stopped', since: null, lastError: null } as const
  if (s.restreamRetrying) {
    return {
      facebook: { configured: true, state: 'retrying', since: null, lastError: null },
      youtube: { configured: true, state: 'running', since: todayAt(18, 41), lastError: null },
    }
  }
  return { facebook: { configured: !s.facebookMissing, ...idle }, youtube: { configured: true, ...idle } }
}

export function createInitialDashboard(s: MockScenario, me: { sessionId: string; isMainPc: boolean }): Dashboard {
  const lyrics = initialMockLyrics(s.noLyrics, s.obs === 'ready', s.lyricsIssue, s.slide)
  if (s.light) lyrics.local = { ...lyrics.local, slideStyle: { choice: 'auto', now: 'light', today: false }, asPicture: true }
  return {
    lanUrl: MOCK_LAN_URL,
    internet: s.internet,
    obs: initialObs(s.obs),
    stream: { mediamtxUp: !s.mediamtxDown, online: false, bitrateKbps: 0, readers: 0, weak: false },
    viewers: scenarioViewers(s),
    viewersLost: s.viewer === 'lost' ? [{ tvId: 'tang-5', tvName: 'Tầng 5', lostAt: Date.now() }] : [],
    restream: initialRestream(s),
    ticker: null,
    tickerPresets: DEFAULT_TICKER_PRESETS.map((text, i) => ({ id: `mac-dinh-${i + 1}`, text })),
    standby: MOCK_STANDBY,
    controllers: initialControllers(me),
    lyrics,
    power: s.heavy ? { level: 'heavy', cpu: 94, ramUsedGb: 14.2, ramGb: 16 } : { level: 'ok', cpu: 32, ramUsedGb: 8.1, ramGb: 16 },
    lyricsDelay: s.lyricsSlow ? mockLyricsDelay(s.camera) : null,
    studio: initialMockStudio(s.obs === 'ready', s.camera),
    media: initialMockMedia(s.usedMedia),
    mediaStage: EMPTY_MEDIA_STAGE,
    autoOpenObs: !s.manualObs,
    sources: initialMockSources(s.obs === 'ready', initialObs(s.obs).currentScene, s.camera !== null),
    cameraWindow: CAMERA_WINDOW_OFF,
    remoteView: REMOTE_VIEW_OFF,
    votes: mockVoteBook.state(false),
  }
}
