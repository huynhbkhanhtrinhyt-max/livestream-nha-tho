// Hằng số của server. Cấu hình theo máy (cổng, IP, stream key...) nằm trong .env (xem env.ts).
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Thư mục gốc của repo (server chạy thẳng TypeScript bằng tsx, không build). */
export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
export const ENV_FILE = path.join(ROOT_DIR, '.env')
export const WEB_DIST_DIR = path.join(ROOT_DIR, 'web', 'dist')
/** Dữ liệu riêng của máy nhà thờ (gitignore): cài đặt nhập trên web, kết quả /kiem-tra. */
export const DATA_DIR = path.join(ROOT_DIR, 'data')
export const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json')
export const DEVICE_REPORTS_FILE = path.join(DATA_DIR, 'device-reports.json')
/** Máy trình chiếu đang lên hình + cách hiện của từng máy. */
export const PROJECTORS_FILE = path.join(DATA_DIR, 'projectors.json')
export const VOTES_FILE = path.join(DATA_DIR, 'votes.json')
/** Vị trí trong OBS của các nguồn đang bị xoay, để về 0° là y như trước. */
export const ROTATIONS_FILE = path.join(DATA_DIR, 'source-rotation.json')
/** Điện thoại làm camera (mã bí mật của từng link). */
export const CAMERA_WINDOW_FILE = path.join(DATA_DIR, 'camera-window.json')
export const CAMERAS_FILE = path.join(DATA_DIR, 'cameras.json')

/**
 * Hash SHA-256 của mã PIN mặc định (hỏi anh Daniel). Daniel quyết định ngày 15/12/2026:
 * repo công khai nên chỉ giữ hash, `.env` `CONTROL_PIN` ghi đè được. Dùng ở controlLock.
 */
export const DEFAULT_PIN_SHA256 = '93e2a45037eb149bd13e633f2cdd848b0caaa04a4f048df7c49de10fb41a3d16'

/** Tên path trong mediamtx/mediamtx.yml. */
export const MEDIAMTX_PATHS = { live: 'live', aac: 'live-aac' } as const

export const INTERVALS = {
  /** Hỏi API MediaMTX xem có hình chưa. */
  mediamtxPollMs: 2000,
  /** Đẩy dữ liệu tới trang điều khiển. */
  dashboardPushMs: 2000,
  /** Ping WebSocket; máy không trả lời 2 lần liền (TV mất wifi) thì bị ngắt. */
  wsHeartbeatMs: 15000,
} as const

/** Hỏi API MediaMTX lỗi từng này lần liên tiếp thì coi là MediaMTX đã tắt. */
export const MEDIAMTX_DOWN_AFTER_FAILURES = 2
