// Hằng số của web. Cổng MediaMTX phải khớp mediamtx/mediamtx.yml.

/** Tên hiển thị chung cho mọi chương trình của nhà thờ (Daniel chốt 16/12/2026). */
export const APP_NAME = 'Live Nhà Thờ'

/** Tên biểu tượng trên Desktop máy chính: bật hệ thống live và mở cửa sổ điều khiển. */
export const LAUNCHER_NAME = 'Live Nhà Thờ'

/**
 * Tiêu đề cửa sổ điều khiển. Bấm biểu tượng khi phần mềm đang mở thì scripts/lib/cua-so.ps1 tìm đúng tiêu đề này trên taskbar
 * để đưa cửa sổ lên (Daniel chốt 24/12): đổi ở đây thì đổi cả bên đó. Trang đã thoát / đã tắt mang tiêu đề khác để không
 * đưa nhầm lên.
 */
export const CONTROL_TITLE = `Điều khiển · ${APP_NAME}`
export const CONTROL_CLOSED_TITLE = `Đã thoát · ${APP_NAME}`
/** Cửa sổ nền trên máy chiếu: scripts/nen-may-chieu.ps1 tìm đúng tiêu đề này để xếp chỗ, đổi ở đây thì đổi cả bên đó. */
export const BACKDROP_TITLE = `Nền máy chiếu · ${APP_NAME}`

/** Logo nhà thờ (tách từ logo chi hội, bỏ chữ + chim bồ câu + nền; Daniel duyệt 20/12) dùng quanh năm, nền trong suốt. */
export const BRAND_LOGO = '/logo-nha-tho.png'
/** Biểu tượng tab trình duyệt / cửa sổ "Live Nhà Thờ" (logo vuông 64px). */
export const BRAND_FAVICON = '/favicon-logo.png'

/** Mùa trang trí Giáng sinh (tuyết rơi, nền đỏ/xanh): 1/12 tới hết 6/1. Ngày khác: nền trơn. Logo nhà thờ dùng quanh năm. */
export const CHRISTMAS_DECOR = { startMonth: 12, startDay: 1, endMonth: 1, endDay: 6 } as const

export const MEDIA = {
  webrtcPort: 8889,
  hlsPort: 8888,
  streamPath: 'live',
  hlsPath: 'live-aac',
  /** Bản nhẹ 480p cho điện thoại / mạng yếu (22/12): máy chính chỉ chuyển khi có máy xem path này. */
  lowPath: 'live-low',
  /** Bản nhẹ 480p kiểu HLS (tiếng AAC): TV mạng yếu, dùng chung với người xem từ xa. */
  hlsLowPath: 'live-xa',
} as const

/** Địa chỉ WHEP (WebRTC) để xem luồng, theo máy đang mở trang. `low` = bản nhẹ 480p. */
export function whepUrl(host = window.location.hostname, variant: 'high' | 'low' = 'high'): string {
  return `http://${host}:${MEDIA.webrtcPort}/${variant === 'low' ? MEDIA.lowPath : MEDIA.streamPath}/whep`
}

/** Địa chỉ HLS dự phòng (tiếng AAC, trễ ~5 giây). `low` = bản nhẹ 480p. */
export function hlsUrl(host = window.location.hostname, variant: 'high' | 'low' = 'high'): string {
  return `http://${host}:${MEDIA.hlsPort}/${variant === 'low' ? MEDIA.hlsLowPath : MEDIA.hlsPath}/index.m3u8`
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
  /** Cách phát ra hình được trên TV này (playRoute.ts). */
  route: 'livestream.route',
  /** Bản vừa cập nhật xong (đặt trước khi tải lại trang, đọc 1 lần để báo "Đã cập nhật"). */
  updated: 'livestream.updated',
  /** Máy này đã xem (hoặc bỏ qua) hướng dẫn cho người mới. */
  guideSeen: 'livestream.guide-seen',
  /** Đã báo 1 lần "máy này chiếu PowerPoint bằng ảnh". */
  lightSeen: 'livestream.light-seen',
  /** Giao diện sáng / tối của màn hình điều khiển trên máy này (lib/theme.ts). */
  theme: 'livestream.theme',
  /** Cột trái của màn hình điều khiển chiếm bao nhiêu bề ngang (lib/columnSplit.ts). */
  leftColumn: 'livestream.left-column',
  /** Bảng slide: mấy ô mỗi hàng (lib/slideColumns.ts). */
  slideColumns: 'livestream.slide-columns',
  /** Bảng slide đang ở phần mềm nào, tab nào của FreeShow, bài nào của từng phần mềm (Daniel chốt 2/1/2027: mở lại như lần trước). */
  deckApp: 'livestream.deck-app',
  freeshowTab: 'livestream.freeshow-tab',
  deckShow: 'livestream.deck-show',
  /** Tên người xem từ xa đã nhập lần trước. */
  remoteName: 'livestream.remote-name',
} as const
