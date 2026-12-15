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

/** Đoán tên máy cho người vận hành (vd "Laptop Windows", "iPhone"). */
export function guessDeviceName(ua: string): string {
  if (/iPhone/i.test(ua)) return 'iPhone'
  if (/iPad/i.test(ua)) return 'iPad'
  if (/Android/i.test(ua) && /Mobi/i.test(ua)) return 'Điện thoại Android'
  if (/Android/i.test(ua)) return 'Máy tính bảng Android'
  if (/Windows/i.test(ua)) return 'Máy tính Windows'
  if (/Macintosh/i.test(ua)) return 'Máy Mac'
  return 'Thiết bị khác'
}
