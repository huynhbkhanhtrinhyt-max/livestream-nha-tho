// Dữ liệu giả cho trang điều khiển (ID tĩnh để dễ debug). Xem .claude/rules/mock-strategy.md
import type { Dashboard, DeviceInfo, InternetState, TvPresence } from '@shared/protocol'

export const MOCK_LAN_URL = 'http://192.168.1.10'
export const MOCK_STANDBY_TEXT = 'Chương trình Giáng sinh sẽ bắt đầu lúc 19:00'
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

export interface MockScenario {
  obsOff: boolean
  internet: InternetState
  noViewers: boolean
  facebookMissing: boolean
}

/** Đọc tình huống giả lập từ URL: ?obs=off ?internet=down|slow ?empty=1 ?fb=none */
export function readScenario(search: string): MockScenario {
  const p = new URLSearchParams(search)
  const internet = p.get('internet')
  return {
    obsOff: p.get('obs') === 'off',
    internet: internet === 'down' || internet === 'slow' ? internet : 'ok',
    noViewers: p.get('empty') === '1',
    facebookMissing: p.get('fb') === 'none',
  }
}

export function createInitialDashboard(s: MockScenario): Dashboard {
  return {
    lanUrl: MOCK_LAN_URL,
    internet: s.internet,
    obs: {
      connected: !s.obsOff,
      streaming: false,
      startedAt: null,
      scenes: s.obsOff ? [] : MOCK_SCENES,
      currentScene: s.obsOff ? null : 'Màn chờ',
    },
    stream: { online: false, bitrateKbps: 0, readers: 0 },
    viewers: s.noViewers ? [] : MOCK_VIEWERS,
    restream: {
      facebook: { configured: !s.facebookMissing, state: 'stopped', since: null, lastError: null },
      youtube: { configured: true, state: 'stopped', since: null, lastError: null },
    },
    ticker: null,
  }
}
