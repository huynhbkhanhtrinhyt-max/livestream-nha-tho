// Những thứ obsService.ts cần từ bên ngoài; test truyền bản giả.
import type { ObsClient } from './obsClient'

export interface ObsServiceOptions {
  url: string
  /** Hỏi mỗi lần nối: Cài đặt trên web → .env → tự đọc cấu hình OBS (settingsService.obsPassword). */
  getPassword: () => Promise<string | undefined>
  createClient: () => ObsClient
  isObsRunning: () => Promise<boolean>
  /** Đường dẫn obs64.exe; null = máy chưa cài OBS (findObs.ts). */
  findObs?: () => Promise<string | null>
  launchObs: (onError: (error: Error) => void, file: string) => void
  /** Tắt hẳn OBS đang treo. */
  killObs?: () => Promise<void>
  now?: () => number
  reconnectMs?: number
  streamWaitMs?: number
  stuckMs?: number
}
