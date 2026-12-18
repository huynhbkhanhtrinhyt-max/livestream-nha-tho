import type { DeviceInfo, DeviceKind } from '@shared/protocol'

export interface DeviceFeatures {
  webrtc: boolean
  hlsNative: boolean
  mse: boolean
}

const KIND_RULES: Array<{ test: RegExp; kind: DeviceKind; label: string }> = [
  { test: /Tizen/i, kind: 'samsung-tizen', label: 'Samsung TV' },
  { test: /Web0S|webOS|NetCast/i, kind: 'lg-webos', label: 'LG TV' },
  { test: /AFT[A-Z]/, kind: 'fire-tv', label: 'Fire TV' },
  { test: /Android TV|GoogleTV|BRAVIA|SHIELD/i, kind: 'android-tv', label: 'Android TV' },
  { test: /SMART-TV|SmartTV|HbbTV/i, kind: 'smart-tv', label: 'Smart TV' },
  { test: /Mobi|Android/i, kind: 'mobile', label: 'Điện thoại' },
]

/** Đoán loại thiết bị từ User-Agent. Hàm thuần để test được. */
export function detectKind(ua: string): { kind: DeviceKind; label: string } {
  const rule = KIND_RULES.find((r) => r.test.test(ua))
  if (rule) return { kind: rule.kind, label: rule.label }
  return { kind: 'desktop', label: /Windows|Macintosh|Linux/i.test(ua) ? 'Máy tính' : 'Thiết bị khác' }
}

/** Kiểm tra năng lực thật của trình duyệt (không dựa vào tên hãng). */
export function getFeatures(): DeviceFeatures {
  const video = document.createElement('video')
  return {
    webrtc: typeof window.RTCPeerConnection === 'function',
    hlsNative: video.canPlayType('application/vnd.apple.mpegurl') !== '',
    mse: 'MediaSource' in window || 'ManagedMediaSource' in window,
  }
}

export function detectDevice(ua: string, features: DeviceFeatures, screen: string): DeviceInfo {
  const { kind, label } = detectKind(ua)
  return { kind, label, ...features, ua: ua.slice(0, 300), screen: screen.slice(0, 20) }
}

/** Thông tin thiết bị đang mở trang. */
export function currentDevice(): DeviceInfo {
  const screen = `${window.screen.width}x${window.screen.height}`
  return detectDevice(navigator.userAgent, getFeatures(), screen)
}

export type PlaybackPlan = 'webrtc' | 'hls' | 'none'

/** Chọn cách phát tốt nhất: WebRTC (nhanh) → HLS (trễ ~5s) → không xem được. */
export function choosePlayback(f: DeviceFeatures): PlaybackPlan {
  if (f.webrtc) return 'webrtc'
  if (f.mse || f.hlsNative) return 'hls'
  return 'none'
}

const TV_KINDS: DeviceKind[] = ['samsung-tizen', 'lg-webos', 'fire-tv', 'android-tv', 'smart-tv']

/** Máy xem là TV (dùng remote, đứng xa): giao diện giữ cỡ chữ và nút to. */
export function isTvKind(kind: DeviceKind): boolean {
  return TV_KINDS.includes(kind)
}

const ANDROID_BRANDS: Array<{ test: RegExp; brand: string }> = [
  { test: /^SM-/i, brand: 'Samsung' },
  { test: /Redmi|POCO|\bMi \d|M2\d{3}|2\d{3}[A-Z0-9]{4,}/, brand: 'Xiaomi' },
  { test: /^CPH\d/i, brand: 'OPPO' },
  { test: /vivo|^V\d{4}/i, brand: 'vivo' },
  { test: /^RMX\d/i, brand: 'realme' },
  { test: /HUAWEI|Honor/i, brand: 'Huawei/Honor' },
  { test: /Nokia/i, brand: 'Nokia' },
]

/** Mã máy Android trong User-Agent (vd "SM-A546E"). Chrome mới hiện "K" nghĩa là đã giấu. */
function androidModel(ua: string): string {
  const model = /Android [\d.]+; ([^;)]+)/.exec(ua)?.[1]?.replace(/ Build\/.*/, '').trim() ?? ''
  return model === 'K' ? '' : model
}

function androidName(ua: string): string {
  const kind = /Mobi/i.test(ua) ? 'Điện thoại' : 'Máy tính bảng'
  const model = androidModel(ua)
  const brand = model ? ANDROID_BRANDS.find((b) => b.test.test(model))?.brand : undefined
  return `${kind} ${brand ?? 'Android'}`
}

/**
 * Đoán tên máy cho người xem/vận hành (vd "iPhone", "Điện thoại Samsung").
 * Trình duyệt không cho biết hãng laptop hay đời iPhone nên không đoán những thứ đó.
 * `maxTouchPoints`: iPadOS 13+ tự báo là Macintosh, chỉ phân biệt được nhờ màn hình cảm ứng.
 */
export function guessDeviceName(ua: string, maxTouchPoints = 0): string {
  const { kind, label } = detectKind(ua)
  if (isTvKind(kind)) return label
  if (/iPhone/i.test(ua)) return 'iPhone'
  if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1)) return 'iPad'
  if (/Android/i.test(ua)) return androidName(ua)
  if (/Windows/i.test(ua)) return 'Máy tính Windows'
  if (/Macintosh/i.test(ua)) return 'Máy Mac'
  if (/Linux|X11|CrOS/i.test(ua)) return 'Máy tính Linux'
  return 'Thiết bị khác'
}
