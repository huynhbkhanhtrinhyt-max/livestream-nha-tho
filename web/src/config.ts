// Hằng số của web. Cổng MediaMTX phải khớp mediamtx/mediamtx.yml.
export const MEDIA = {
  webrtcPort: 8889,
  hlsPort: 8888,
  streamPath: 'live',
  hlsPath: 'live-aac',
} as const

/** Địa chỉ WHEP (WebRTC) để xem luồng, theo máy đang mở trang. */
export function whepUrl(host = window.location.hostname): string {
  return `http://${host}:${MEDIA.webrtcPort}/${MEDIA.streamPath}/whep`
}

/** Địa chỉ HLS dự phòng (tiếng AAC, trễ ~5 giây). */
export function hlsUrl(host = window.location.hostname): string {
  return `http://${host}:${MEDIA.hlsPort}/${MEDIA.hlsPath}/index.m3u8`
}

/** Trang player có sẵn của MediaMTX, dùng khi web của mình lỗi. */
export function fallbackPlayerUrl(lanUrl: string): string {
  try {
    const { hostname } = new URL(lanUrl)
    return `http://${hostname}:${MEDIA.webrtcPort}/${MEDIA.streamPath}`
  } catch {
    return ''
  }
}

/** Chữ chạy nằm mép trên để không đè lời bài hát (lời trong OBS nằm mép dưới). */
export const TICKER_POSITION: 'top' | 'bottom' = 'top'

/** Chữ chạy hết bề ngang màn hình trong khoảng này (giây), TV to hay nhỏ đều như nhau. */
export const TICKER_SCREEN_CROSS_SECONDS = 9

/** Ngưỡng chất lượng hình (kbps) hiển thị cho người vận hành. */
export const QUALITY_KBPS = { good: 2000, fair: 800 } as const

export const STORAGE_KEYS = {
  tv: 'livestream.tv',
  token: 'livestream.token',
} as const
