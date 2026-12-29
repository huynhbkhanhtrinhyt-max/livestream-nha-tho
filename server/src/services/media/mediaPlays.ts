// Video nào đang chiếu, còn bao lâu: hỏi OBS mỗi giây, chỉ hỏi khi video đang hiện (tách khỏi mediaService.ts cho gọn, 29/12). Lúc trả lời thì cộng
// thêm thời gian đã trôi qua từ lần hỏi: gửi số cũ tới 1 giây là thanh thời gian trên màn hình điều khiển giật tới giật lui.
import type { MediaPlay } from '../../../../shared/protocol'
import type { StoredMedia } from './mediaLibrary'
import type { MediaObs } from './mediaObs'

export const POLL_MS = 1_000

export interface MediaPlaysDeps {
  list: () => StoredMedia[]
  isShowing: (name: string) => boolean
  status: MediaObs['status']
  /** Video vừa hết, tạm dừng hoặc thôi chiếu: báo ngay, không chờ nhịp 2 giây của dashboard. */
  onChange: () => void
  now?: () => number
}

/** Còn bao lâu sau `passedMs` nữa. Video lặp thì vòng lại từ đầu; hết hẳn chưa là do OBS báo, ở đây chỉ dừng ở 0. */
export function playAfter(play: MediaPlay, loop: boolean, passedMs: number): MediaPlay {
  if (play.state !== 'playing' || play.leftMs === null || !play.totalMs) return play
  const left = play.leftMs - passedMs
  return { ...play, leftMs: left > 0 ? left : loop ? play.totalMs + (left % play.totalMs) : 0 }
}

export function createMediaPlays({ list, isShowing, status, onChange, now = Date.now }: MediaPlaysDeps) {
  const plays = new Map<string, MediaPlay & { asked: number }>()
  let timer: NodeJS.Timeout | null = null
  let polling = false

  async function poll(): Promise<void> {
    if (polling) return
    polling = true
    try {
      const showing = list().filter((item) => item.kind === 'video' && isShowing(item.name))
      let changed = [...plays.keys()].some((name) => !showing.some((item) => item.name === name))
      for (const name of plays.keys()) if (!showing.some((item) => item.name === name)) plays.delete(name)
      for (const { name } of showing) {
        const next = await status(name)
        if (plays.get(name)?.state !== next.state) changed = true
        plays.set(name, { ...next, asked: now() })
      }
      if (changed) onChange()
    } catch {
      // OBS vừa mất nối hoặc nguồn vừa bị gỡ: lượt sau hỏi lại
    } finally {
      polling = false
    }
  }

  return {
    of({ name, loop }: Pick<StoredMedia, 'name' | 'loop'>): MediaPlay | null {
      const known = isShowing(name) ? plays.get(name) : undefined
      if (!known) return null
      const { asked, ...play } = known
      return playAfter(play, loop, now() - asked)
    },
    poll,
    start(): void {
      timer ??= setInterval(() => void poll(), POLL_MS)
    },
    stop(): void {
      if (timer) clearInterval(timer)
      timer = null
    },
  }
}
