// TV "có tiếng mà màn hình đen" (TV LG 65UP7550PTC, Daniel gặp 22/12): đổi sang cách phát khác và nhớ cho TV đó, lần sau
// vào xem là có hình ngay (Daniel chốt 23/12). Thứ tự: WebRTC → HLS (hls.js) → HLS có sẵn của TV.
import { isTvKind, type DeviceFeatures } from '@/lib/detectDevice'
import type { DeviceKind } from '@shared/protocol'
import { STORAGE_KEYS } from '@/config'

export type PlayRoute = 'webrtc' | 'hls' | 'hls-native'

/** Trình duyệt TV LG tới Chrome 87 (webOS 6 đời 2021 trở về trước): đã thử thật, WebRTC chỉ có tiếng. */
const LG_NO_WEBRTC_VIDEO = 87

export function isOldLg(ua: string): boolean {
  if (!/Web0S|webOS|NetCast/i.test(ua)) return false
  const version = /Chr[o0]me\/(\d+)/i.exec(ua)?.[1]
  return version === undefined || Number(version) <= LG_NO_WEBRTC_VIDEO
}

/** Cách phát tiếp theo khi cách đang dùng không ra hình; null = hết cách. */
export function nextRoute(route: PlayRoute, features: Pick<DeviceFeatures, 'mse' | 'hlsNative'>): PlayRoute | null {
  if (route === 'webrtc' && features.mse) return 'hls'
  if (route !== 'hls-native' && features.hlsNative) return 'hls-native'
  return null
}

const isRoute = (value: string | null): value is PlayRoute => value === 'webrtc' || value === 'hls' || value === 'hls-native'

function stored(): PlayRoute | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEYS.route)
    return isRoute(value) ? value : null
  } catch {
    return null // TV chặn bộ nhớ trình duyệt
  }
}

/** Nhớ cách phát ĐÃ RA HÌNH trên TV này. Máy tính, điện thoại không nhớ: đen là do lúc đó, không phải do máy. */
export function rememberRoute(route: PlayRoute, kind: DeviceKind): void {
  if (!isTvKind(kind)) return
  try {
    window.localStorage.setItem(STORAGE_KEYS.route, route)
  } catch {
    // Không nhớ được thì lần sau tự dò lại (mất vài giây)
  }
}

/** Cách đã nhớ không còn ra hình: quên đi, lần sau dò lại từ đầu. */
export function forgetRoute(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.route)
  } catch {
    // TV chặn bộ nhớ trình duyệt: không có gì để quên
  }
}

/** Cách phát lúc mở trang: `?mode=` ép · đã nhớ · TV LG đời cũ vào thẳng HLS · còn lại WebRTC. null = máy không xem được. */
export function initialRoute(features: DeviceFeatures, ua: string, search: string, saved: PlayRoute | null = stored()): PlayRoute | null {
  const canHls = features.mse || features.hlsNative
  const hls: PlayRoute = features.mse ? 'hls' : 'hls-native'
  const forced = new URLSearchParams(search).get('mode')
  if (forced === 'hls' && canHls) return hls
  if (forced === 'webrtc' && features.webrtc) return 'webrtc'
  if (!features.webrtc) return canHls ? (saved === 'hls-native' && features.hlsNative ? saved : hls) : null
  if (saved === 'hls-native' && features.hlsNative) return saved
  if (canHls && (saved === 'hls' || (saved === null && isOldLg(ua)))) return hls
  return 'webrtc'
}
