// Hình cho trang /nen-may-chieu (cửa sổ máy chiếu của phần mềm, 29/12): ảnh / video đang chọn + lời hoặc slide ở trên. Chỉ báo khi có gì mới: đổi file, đổi
// slide, bật / tắt lặp, vừa tua, tạm dừng. Trang tự chạy video ở giữa 2 lần báo.
import { randomBytes } from 'node:crypto'
import { EMPTY_STAGE, type BackdropView, type MediaItem, type MediaPlay, type OverlayDisplay, type StageView } from '../../../../shared/protocol'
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
  /** Trang vẽ xong bài FreeShow tự chiếu. */
  onReady?: () => void
  now?: () => number
  key?: string
}

export function createBackdropFeed({ picture, onChange, onReady = () => {}, now = Date.now, key = randomBytes(16).toString('hex') }: BackdropFeedDeps) {
  const listeners = new Set<(view: StageView) => void>()
  let sent = EMPTY_STAGE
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
    /** `pictureOn`: cho hiện ảnh / video đang chọn không; `display`: lời hoặc slide vẽ ở trên. */
    update({ pictureOn: wanted, display }: { pictureOn: boolean; display: OverlayDisplay | null }): void {
      const next = read()
      const samePicture = next ? onTrack(next) : last === null
      const pictureOn = wanted && next !== null
      if (samePicture && pictureOn === sent.pictureOn && JSON.stringify(display) === JSON.stringify(sent.display)) return
      // Hiện lại thì phải gửi chỗ đang tới: lúc ẩn trang cho video đứng yên.
      const moved = !samePicture || (pictureOn && !sent.pictureOn)
      if (moved) last = next && { ...next, since: now() }
      sent = { picture: moved ? (next?.view ?? null) : sent.picture, pictureOn, display }
      listeners.forEach((listener) => listener(sent))
    },
    opens: (given: string): boolean => given === key,
    pagePath: `/nen-may-chieu?key=${key}`,
    /** GET /api/backdrop: gửi hình hiện giờ rồi báo tiếp khi đổi. Trả hàm thôi nghe. */
    listen(listener: (view: StageView) => void): () => void {
      listeners.add(listener)
      listener({ ...sent, picture: read()?.view ?? null })
      return () => void listeners.delete(listener)
    },
    reportReady: onReady,
    /** Trang báo máy này không chiếu được file `url`: coi như chưa chọn ảnh / video. */
    reportBroken(url: string): void {
      if (brokenUrl === url) return
      brokenUrl = url
      log.warn('Máy chiếu không chiếu được ảnh / video đang chọn')
      onChange()
    },
  }
}

export type BackdropFeed = ReturnType<typeof createBackdropFeed>
