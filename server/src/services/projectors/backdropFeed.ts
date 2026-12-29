// Hình cho trang /nen-may-chieu (cửa sổ nền trên máy chiếu, 29/12): file nào, video tới đâu. Chỉ báo khi có gì mới: đổi file, bật / tắt lặp, vừa tua,
// tạm dừng. Trang tự chạy video ở giữa 2 lần báo.
import { randomBytes } from 'node:crypto'
import type { BackdropView, MediaItem, MediaPlay } from '../../../../shared/protocol'
import { log } from '../../lib/log'

/** Lệch quá chừng này so với chỗ trang đang chạy tới thì coi là vừa tua. */
const JUMP_MS = 700

export interface IdlePicture {
  url: string
  kind: MediaItem['kind']
  loop: boolean
  play: MediaPlay | null
}

export interface BackdropFeedDeps {
  /** Ảnh / video đang chọn (mediaService.idle); null = chưa chọn gì. */
  picture: () => IdlePicture | null
  onChange: () => void
  now?: () => number
  key?: string
}

export function createBackdropFeed({ picture, onChange, now = Date.now, key = randomBytes(16).toString('hex') }: BackdropFeedDeps) {
  const listeners = new Set<(view: BackdropView | null) => void>()
  let last: { view: BackdropView; totalMs: number | null; since: number } | null = null
  let brokenUrl: string | null = null

  function read(): { view: BackdropView; totalMs: number | null } | null {
    const item = picture()
    if (!item) return null
    const { url, kind, loop, play } = item
    const totalMs = play?.totalMs ?? null
    const atMs = totalMs === null || play?.leftMs == null ? 0 : totalMs - play.leftMs
    return { view: { url, kind, loop, atMs, running: play?.state === 'playing' }, totalMs }
  }

  /** Trang tự chạy tới đúng chỗ này rồi thì khỏi báo. */
  function onTrack({ view, totalMs }: NonNullable<ReturnType<typeof read>>): boolean {
    if (!last || last.view.url !== view.url || last.view.loop !== view.loop || last.view.running !== view.running) return false
    if (totalMs === null) return true
    const raw = last.view.atMs + (last.view.running ? now() - last.since : 0)
    const off = Math.abs((view.loop ? raw % totalMs : Math.min(raw, totalMs)) - view.atMs)
    return Math.min(off, totalMs - off) < JUMP_MS
  }

  return {
    hasPicture: (): boolean => {
      const url = picture()?.url ?? null
      return url !== null && url !== brokenUrl
    },
    failed: (): boolean => brokenUrl !== null && picture()?.url === brokenUrl,
    update(): void {
      const next = read()
      if (!next) {
        if (!last) return
        last = null
        listeners.forEach((listener) => listener(null))
        return
      }
      if (onTrack(next)) return
      last = { ...next, since: now() }
      listeners.forEach((listener) => listener(next.view))
    },
    opens: (given: string): boolean => given === key,
    pagePath: `/nen-may-chieu?key=${key}`,
    /** GET /api/backdrop: gửi hình hiện giờ rồi báo tiếp khi đổi. Trả hàm thôi nghe. */
    listen(listener: (view: BackdropView | null) => void): () => void {
      listeners.add(listener)
      listener(read()?.view ?? null)
      return () => void listeners.delete(listener)
    },
    /** Trang báo máy này không chiếu được file `url`: ẩn cửa sổ nền, thẻ Thiết bị trình chiếu báo chọn file khác. */
    reportBroken(url: string): void {
      if (brokenUrl === url) return
      brokenUrl = url
      log.warn('Máy chiếu không chiếu được ảnh / video đang chọn')
      onChange()
    },
  }
}

export type BackdropFeed = ReturnType<typeof createBackdropFeed>
