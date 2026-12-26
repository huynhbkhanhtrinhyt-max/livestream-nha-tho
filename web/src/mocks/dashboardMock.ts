// Dữ liệu giả cho trang điều khiển (ID tĩnh để dễ debug). Xem .claude/rules/mock-strategy.md
import {
  DEFAULT_STANDBY_LOOK,
  DEFAULT_TICKER_PRESETS,
  REMOTE_VIEW_OFF,
  type Dashboard,
  type DeviceInfo,
  type InternetState,
  type ObsState,
  type StandbyState,
  type StreamLag,
  type TvPresence,
} from '@shared/protocol'
import { MOCK_LOCAL_SCENARIOS, type MockLocalScenario } from './localSlidesMock'
import { initialMockLyrics, type MockLyricsIssue } from './lyricsMock'
import { initialMockMedia } from './mediaMock'
import { initialMockSources } from './sourcesMock'
import { initialMockStudio, mockLyricsDelay, type MockCameraScenario } from './studioMock'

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

/** Tình huống OBS để duyệt giao diện kết nối OBS. */
export type MockObsScenario = 'ready' | 'off' | 'starting' | 'error' | 'nosignal' | 'noscene'

const OBS_SCENARIOS: MockObsScenario[] = ['off', 'starting', 'error', 'nosignal', 'noscene']

export const MOCK_OBS_PROBLEM = 'Sai mật khẩu kết nối OBS.'

export interface MockScenario {
  obs: MockObsScenario
  mediamtxDown: boolean
  internet: InternetState
  noViewers: boolean
  facebookMissing: boolean
  /** ?lyrics=none: chưa có máy trình chiếu nào, OBS chưa có lớp lời bài hát. */
  noLyrics: boolean
  /** ?lyrics=noimage (chưa nhận được ảnh slide) | ?lyrics=offline (máy đang lên hình mất kết nối). */
  lyricsIssue: MockLyricsIssue | null
  /** ?lyrics=slow: lời từ FreeShow về chậm (lý do: xem mockLyricsDelay). */
  lyricsSlow: boolean
  /** ?slide=local|onescreen|freeshow|both|idle: đang chọn kiểu "Máy này". */
  slide: MockLocalScenario | null
  /** ?camera=lost|weak|4k: điện thoại làm camera ngừng kết nối / mạng yếu / đang gửi 4K. */
  camera: MockCameraScenario | null
  /** ?stream=weak: hình từ OBS về máy chủ bị rơi gói (Kết nối kém). */
  streamWeak: boolean
  /** ?stream=lag: máy chính xử lý không kịp vì camera USB đặt 60 hình/giây (hình giật, có nút giảm camera). */
  streamLag: boolean
  /** ?viewer=weak (2 máy xem mạng yếu) | ?viewer=lost (1 máy vừa mất kết nối). */
  viewer: 'weak' | 'lost' | null
  /** ?audio=lost: nguồn "Bàn mixer" ngưng báo mức tiếng sau 8 giây. */
  audioLost: boolean
  /** ?restream=retrying: Facebook mất kết nối đang thử lại, YouTube đang phát. */
  restreamRetrying: boolean
  serverLost: boolean
  /** ?media=used: ảnh / video của buổi trước nằm ở mục Đã dùng. */
  usedMedia: boolean
}

/** ?stream=lag */
export const MOCK_LAG: StreamLag = {
  cause: 'encoder',
  droppedPercent: 22,
  heavyCameras: [{ name: 'Camera 1', detail: '1920x1080, 60 hình/giây' }],
  obsFps: 30,
}

/**
 * Đọc tình huống giả lập từ URL: ?obs=off|starting|error|nosignal|noscene ?mediamtx=down
 * ?internet=down|slow ?empty=1 ?fb=none ?lyrics=none|noimage|offline|slow ?slide=local|onescreen|freeshow|both|idle ?camera=lost|weak|4k ?stream=weak|lag
 * ?viewer=weak|lost ?audio=lost ?restream=retrying ?server=lost ?media=used (xem .claude/rules/mock-strategy.md).
 */
export function readScenario(search: string): MockScenario {
  const p = new URLSearchParams(search)
  const internet = p.get('internet')
  const obs = p.get('obs')
  const lyrics = p.get('lyrics')
  const camera = p.get('camera')
  const viewer = p.get('viewer')
  const slide = p.get('slide')
  return {
    obs: OBS_SCENARIOS.find((s) => s === obs) ?? 'ready',
    mediamtxDown: p.get('mediamtx') === 'down',
    internet: internet === 'down' || internet === 'slow' ? internet : 'ok',
    noViewers: p.get('empty') === '1',
    facebookMissing: p.get('fb') === 'none',
    noLyrics: lyrics === 'none',
    lyricsIssue: lyrics === 'noimage' || lyrics === 'offline' ? lyrics : null,
    lyricsSlow: lyrics === 'slow',
    slide: MOCK_LOCAL_SCENARIOS.find((s) => s === slide) ?? null,
    camera: camera === 'lost' || camera === 'weak' || camera === '4k' ? camera : null,
    streamWeak: p.get('stream') === 'weak',
    streamLag: p.get('stream') === 'lag',
    viewer: viewer === 'weak' || viewer === 'lost' ? viewer : null,
    audioLost: p.get('audio') === 'lost',
    restreamRetrying: p.get('restream') === 'retrying',
    serverLost: p.get('server') === 'lost',
    usedMedia: p.get('media') === 'used',
  }
}

function initialObs(s: MockObsScenario): ObsState {
  const status = s === 'off' || s === 'starting' || s === 'error' ? s : 'ready'
  const scenes = status === 'ready' && s !== 'noscene' ? mockScenes() : []
  return {
    status,
    problem: s === 'error' ? MOCK_OBS_PROBLEM : null,
    streaming: false,
    startedAt: null,
    scenes,
    currentScene: scenes[0] ?? null,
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
    lyrics: initialMockLyrics(s.noLyrics, s.obs === 'ready', s.lyricsIssue, s.slide),
    lyricsDelay: s.lyricsSlow ? mockLyricsDelay(s.camera) : null,
    studio: initialMockStudio(s.obs === 'ready', s.camera),
    media: initialMockMedia(s.usedMedia),
    sources: initialMockSources(s.obs === 'ready', initialObs(s.obs).currentScene, s.camera !== null),
    remoteView: REMOTE_VIEW_OFF,
  }
}
