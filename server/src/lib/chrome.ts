// Mở Chrome riêng cho live (Daniel chốt 21/12): Chrome thường tự ngừng vẽ khi cửa sổ bị cửa sổ khác che, nên OBS chụp
// cửa sổ YouTube (Window Capture) thấy hình đứng/đen lúc người vận hành quay về trang điều khiển. Mở Chrome với hồ sơ
// riêng (data/chrome-live) và tắt chế độ đó. Hồ sơ riêng nên các cờ có tác dụng cả khi Chrome thường đang mở.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

export const CHROME_LIVE_FLAGS = [
  '--disable-features=CalculateNativeWinOcclusion',
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling',
  '--no-first-run',
  '--no-default-browser-check',
  // Đóng cửa sổ là Chrome tắt hẳn (không chạy nền), để biết lúc nào gỡ nguồn khỏi OBS.
  '--disable-background-mode',
]

/** Các chỗ Chrome hay được cài trên Windows (cài cho cả máy hoặc riêng 1 tài khoản). */
export function chromeCandidates(env: NodeJS.ProcessEnv): string[] {
  const roots = [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA].filter((root): root is string => Boolean(root))
  return roots.map((root) => path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'))
}

export function findChrome(env: NodeJS.ProcessEnv = process.env, exists: (file: string) => boolean = existsSync): string | null {
  return chromeCandidates(env).find(exists) ?? null
}

/** Chrome đang dùng hồ sơ này không: Chrome giữ file `lockfile` suốt lúc chạy, tắt (kể cả tắt ngang) là Windows tự xoá. */
export function isProfileInUse(profileDir: string, exists: (file: string) => boolean = existsSync): boolean {
  return exists(path.join(profileDir, 'lockfile'))
}

/** Mở 1 cửa sổ Chrome cho live ở `url`; tiến trình chạy riêng (đóng server không đóng Chrome). */
export function launchChromeForLive(chromePath: string, profileDir: string, url: string, onError: (error: Error) => void): void {
  const child = spawn(chromePath, [`--user-data-dir=${profileDir}`, ...CHROME_LIVE_FLAGS, '--new-window', url], {
    detached: true,
    stdio: 'ignore',
  })
  child.on('error', onError)
  child.unref()
}
