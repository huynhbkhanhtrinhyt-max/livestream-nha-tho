// Khi chưa nối được OBS: OBS tắt hẳn, đang mở, hay mở rồi nhưng không cho điều khiển. Hàm thuần để test.
import type { ObsState } from '../../../shared/protocol'

/** Sau khi bấm [Mở OBS], OBS cần vài giây mới nhận kết nối: hiện "Đang mở OBS…" tối đa chừng này. */
export const LAUNCH_GRACE_MS = 30_000
/** OBS vừa chạy (do người mở tay) mà chưa nhận kết nối: chờ chừng này mới báo lỗi. */
export const STARTUP_GRACE_MS = 15_000

export const OBS_PROBLEMS = {
  auth: 'Sai mật khẩu kết nối OBS. Vào menu ☰ → Cài đặt → Mật khẩu OBS: để trống để tự lấy từ OBS, rồi Lưu.',
  noWebsocket:
    'OBS đã mở nhưng chưa cho phép điều khiển. Trong OBS: Tools (Công cụ) → WebSocket Server Settings → tick "Enable WebSocket server".',
  hung: 'OBS không trả lời (có thể bị treo). Bấm Mở lại OBS.',
  notInstalled: 'Máy chính chưa cài OBS nên chưa phát live được. Slide vẫn chiếu bình thường.',
  cannotLaunch: 'Không mở được OBS. Nhờ anh Daniel kiểm tra OBS đã cài chưa.',
} as const

type ObsData = Pick<ObsState, 'streaming' | 'startedAt' | 'scenes' | 'currentScene' | 'autoStart' | 'hung'>
/** Chưa nối OBS thì không có số liệu phát/cảnh. `autoStart` do obsAutoStart quyết định, ghép vào lúc dựng dashboard. */
export const NO_DATA: ObsData = { streaming: false, startedAt: null, scenes: [], currentScene: null, autoStart: false, hung: false }

export interface DisconnectedInput {
  now: number
  authFailed: boolean
  launchFailed: boolean
  /** Lúc bấm [Mở OBS] gần nhất. */
  launchedAt: number | null
  /** Lúc thấy tiến trình OBS chạy (mà chưa nối được); null nếu OBS không chạy. */
  runningSince: number | null
}

export function disconnectedStatus(input: DisconnectedInput): Pick<ObsState, 'status' | 'problem'> {
  const launching = input.launchedAt !== null && input.now - input.launchedAt < LAUNCH_GRACE_MS
  if (input.authFailed) return { status: 'error', problem: OBS_PROBLEMS.auth }
  if (input.launchFailed) return { status: 'error', problem: OBS_PROBLEMS.cannotLaunch }
  if (input.runningSince === null) return { status: launching ? 'starting' : 'off', problem: null }
  if (launching || input.now - input.runningSince < STARTUP_GRACE_MS) return { status: 'starting', problem: null }
  return { status: 'error', problem: OBS_PROBLEMS.noWebsocket }
}
