// Xem nhanh 1 file video bằng ffmpeg (chỉ đọc phần đầu file, không chuyển đổi gì): có hình không, dài mấy giây, quay dọc hay ngang.
import { execFile } from 'node:child_process'
import { parseDuration } from './standbyVideoArgs'

export interface MediaInfo {
  hasPicture: boolean
  seconds: number | null
  /** Phải xoay theo chiều kim đồng hồ mấy độ thì hình mới đứng thẳng (điện thoại quay dọc ghi kèm góc, OBS không tự xoay). */
  rotation: number
}

/** Chữ `ffmpeg -i <file>` in ra. Ảnh bìa của file nhạc không tính là hình. */
export function parseMediaInfo(text: string): MediaInfo {
  const hasPicture = text.split(/\r?\n/).some((line) => /Stream #.*Video:/.test(line) && !line.includes('attached pic'))
  // ffmpeg ghi góc ngược chiều kim đồng hồ, OBS xoay theo chiều kim đồng hồ.
  const angle = Number(/rotation of (-?\d+(?:\.\d+)?) degrees/.exec(text)?.[1] ?? 0)
  return { hasPicture, seconds: parseDuration(text), rotation: (((Math.round(-angle / 90) * 90) % 360) + 360) % 360 }
}

/** Không ra file nào nên ffmpeg luôn thoát với mã lỗi: chỉ đọc chữ nó in. Quá 15 giây hoặc thiếu ffmpeg thì null. */
export function probeMedia(file: string): Promise<MediaInfo | null> {
  return new Promise((resolve) => {
    execFile('ffmpeg', ['-hide_banner', '-i', file], { windowsHide: true, timeout: 15_000 }, (error, _stdout, stderr) => {
      const missing = error && 'code' in error && error.code === 'ENOENT'
      resolve(missing || !stderr ? null : parseMediaInfo(stderr))
    })
  })
}
