// Tình huống giả lập đọc từ URL của trang điều khiển (tách khỏi dashboardMock.ts 29/12). Danh sách đủ: .claude/rules/mock-strategy.md
import type { InternetState, StreamLag } from '@shared/protocol'
import { MOCK_LOCAL_SCENARIOS, type MockLocalScenario } from './localSlidesMock'
import type { MockLyricsIssue } from './lyricsMock'
import type { MockCameraScenario } from './studioMock'

/** Tình huống OBS để duyệt giao diện kết nối OBS. */
export type MockObsScenario = 'ready' | 'off' | 'starting' | 'error' | 'nosignal' | 'noscene' | 'missing' | 'hung'

const OBS_SCENARIOS: MockObsScenario[] = ['off', 'starting', 'error', 'nosignal', 'noscene', 'missing', 'hung']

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
  /** ?openobs=0: Cài đặt đang tắt "Tự mở OBS" (dùng chung với ?obs=off). */
  manualObs: boolean
  /** ?power=heavy: máy chính đang quá tải. */
  heavy: boolean
  /** ?style=light: máy yếu, PowerPoint chiếu bằng ảnh. */
  light: boolean
}

/** ?stream=lag */
export const MOCK_LAG: StreamLag = {
  cause: 'encoder',
  droppedPercent: 22,
  heavyCameras: [{ name: 'Camera 1', detail: '1920x1080, 60 hình/giây' }],
  obsFps: 30,
}

/**
 * Đọc tình huống giả lập từ URL: ?obs=off|starting|error|nosignal|noscene|missing|hung ?power=heavy ?style=light ?mediamtx=down
 * ?internet=down|slow ?empty=1 ?fb=none ?lyrics=none|noimage|offline|slow ?slide=local|onescreen|freeshow|both|idle ?camera=lost|weak|4k ?stream=weak|lag
 * ?viewer=weak|lost ?audio=lost ?restream=retrying ?server=lost ?media=used ?openobs=0 (xem .claude/rules/mock-strategy.md).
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
    manualObs: p.get('openobs') === '0',
    heavy: p.get('power') === 'heavy',
    light: p.get('style') === 'light',
  }
}
