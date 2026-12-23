// Đọc tin nhắn trình duyệt gửi lên /ws: JSON đúng schema (shared/protocol.ts), sai thì ghi nhật ký rồi bỏ qua.
import type { RawData } from 'ws'
import { clientMessageSchema, type ClientMessage } from '../../../shared/protocol'
import { log } from '../lib/log'

function rawToText(raw: RawData): string {
  if (Buffer.isBuffer(raw)) return raw.toString('utf8')
  if (Array.isArray(raw)) return Buffer.concat(raw).toString('utf8')
  return Buffer.from(raw).toString('utf8')
}

export function parseClientMessage(raw: RawData): ClientMessage | null {
  let data: unknown
  try {
    data = JSON.parse(rawToText(raw))
  } catch {
    log.warn('WebSocket: bỏ qua tin nhắn không phải JSON')
    return null
  }
  const parsed = clientMessageSchema.safeParse(data)
  if (parsed.success) return parsed.data
  const type = typeof data === 'object' && data !== null && 'type' in data ? String(data.type).slice(0, 40) : '?'
  log.warn(`WebSocket: bỏ qua tin nhắn sai định dạng (type=${type})`)
  return null
}
