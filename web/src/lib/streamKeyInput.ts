// Ô dán stream key: người dùng hay dán cả địa chỉ "rtmp://.../live2/<khoá>" thay vì chỉ khoá → tự tách ra.
import { RESTREAM_SERVER_PATTERN } from '@shared/protocol'

export interface PastedKey {
  key: string
  /** Có khi người dùng dán cả địa chỉ máy chủ. */
  server?: string
}

const FULL_URL = /^(rtmps?:\/\/\S+)\/([^/\s]+)$/i

export function parsePastedKey(value: string): PastedKey {
  const trimmed = value.trim()
  const match = FULL_URL.exec(trimmed)
  return match ? { server: match[1], key: match[2] } : { key: trimmed }
}

/** Câu báo lỗi tiếng Việt nếu không dùng được; null nếu được. */
export function streamKeyProblem(key: string): string | null {
  if (key.length < 4) return 'Stream key quá ngắn, hãy dán lại cho đủ'
  if (/[\s/]/.test(key)) return 'Stream key không được có dấu cách hay dấu "/", hãy dán lại'
  return null
}

/** Ô "Máy chủ": chỉ tên máy + 1 đoạn (vd rtmp://a.rtmp.youtube.com/live2), không chứa stream key. */
export const isServerUrl = (value: string): boolean => RESTREAM_SERVER_PATTERN.test(value.trim())
