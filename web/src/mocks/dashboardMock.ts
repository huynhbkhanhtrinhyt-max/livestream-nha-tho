// Dữ liệu giả cho trang điều khiển (ID tĩnh để dễ debug). Xem .claude/rules/mock-strategy.md
import { DEFAULT_TICKER_PRESETS, type Dashboard, type DeviceInfo, type InternetState, type ObsState, type TvPresence } from '@shared/protocol'
import { MOCK_LYRIC_SLIDES, MOCK_LYRICS_SENDER } from './lyricsMock'

export const MOCK_LAN_URL = 'http://192.168.1.10'
export const MOCK_STANDBY_TEXT = 'Chương trình sẽ bắt đầu lúc 19:00'
export const MOCK_SCENES = ['Màn chờ', 'Camera 1', 'Camera 2']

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
  { tvId: 'tang-1', tvName: 'Tầng 1', device: device('samsung-tizen', 'Samsung TV'), playback: 'webrtc', state: 'playing', connectedAt: todayAt(18, 41) },
  { tvId: 'tang-2', tvName: 'Tầng 2', device: device('desktop', 'Laptop'), playback: 'webrtc', state: 'playing', connectedAt: todayAt(18, 42) },
  { tvId: 'tang-3', tvName: 'Tầng 3', device: device('lg-webos', 'LG TV', false), playback: 'hls', state: 'playing', connectedAt: todayAt(18, 44) },
  { tvId: 'ngoai-troi', tvName: 'Ngoài trời', device: device('android-tv', 'Android TV'), playback: 'webrtc', state: 'playing', connectedAt: todayAt(18, 47) },
  // Đang kết nối: KHÔNG được hiện trong "Thiết bị xem live"
  { tvId: 'tang-4', tvName: 'Tầng 4', device: device('samsung-tizen', 'Samsung TV'), playback: 'webrtc', state: 'connecting', connectedAt: todayAt(18, 50) },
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
  /** ?lyrics=none: laptop trình chiếu chưa nối, OBS chưa có lớp lời bài hát. */
  noLyrics: boolean
}

/**
 * Đọc tình huống giả lập từ URL: ?obs=off|starting|error|nosignal|noscene ?mediamtx=down
 * ?internet=down|slow ?empty=1 ?fb=none ?lyrics=none (xem .claude/rules/mock-strategy.md).
 */
export function readScenario(search: string): MockScenario {
  const p = new URLSearchParams(search)
  const internet = p.get('internet')
  const obs = p.get('obs')
  return {
    obs: OBS_SCENARIOS.find((s) => s === obs) ?? 'ready',
    mediamtxDown: p.get('mediamtx') === 'down',
    internet: internet === 'down' || internet === 'slow' ? internet : 'ok',
    noViewers: p.get('empty') === '1',
    facebookMissing: p.get('fb') === 'none',
    noLyrics: p.get('lyrics') === 'none',
  }
}

function initialObs(s: MockObsScenario): ObsState {
  const status = s === 'off' || s === 'starting' || s === 'error' ? s : 'ready'
  const scenes = status === 'ready' && s !== 'noscene' ? MOCK_SCENES : []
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

export function createInitialDashboard(s: MockScenario, me: { sessionId: string; isMainPc: boolean }): Dashboard {
  return {
    lanUrl: MOCK_LAN_URL,
    internet: s.internet,
    obs: initialObs(s.obs),
    stream: { mediamtxUp: !s.mediamtxDown, online: false, bitrateKbps: 0, readers: 0 },
    viewers: s.noViewers ? [] : MOCK_VIEWERS,
    restream: {
      facebook: { configured: !s.facebookMissing, state: 'stopped', since: null, lastError: null },
      youtube: { configured: true, state: 'stopped', since: null, lastError: null },
    },
    ticker: null,
    tickerPresets: DEFAULT_TICKER_PRESETS.map((text, i) => ({ id: `mac-dinh-${i + 1}`, text })),
    controllers: initialControllers(me),
    lyrics: {
      mode: 'off',
      sender: s.noLyrics ? null : { deviceName: MOCK_LYRICS_SENDER, online: true },
      slide: s.noLyrics
        ? null
        : { text: MOCK_LYRIC_SLIDES[1], index: 2, total: MOCK_LYRIC_SLIDES.length, kind: 'lyrics', hasImage: true },
      display: null,
      inObs: s.obs === 'ready' ? !s.noLyrics : null,
    },
  }
}
