// Video nào đang chiếu, còn bao lâu: hỏi OBS mỗi giây, chỉ hỏi khi video đang hiện (tách khỏi mediaService.ts cho gọn, 29/12).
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
}

export function createMediaPlays({ list, isShowing, status, onChange }: MediaPlaysDeps) {
  const plays = new Map<string, MediaPlay>()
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
        plays.set(name, next)
      }
      if (changed) onChange()
    } catch {
      // OBS vừa mất nối hoặc nguồn vừa bị gỡ: lượt sau hỏi lại
    } finally {
      polling = false
    }
  }

  return {
    of: (name: string): MediaPlay | null => (isShowing(name) ? (plays.get(name) ?? null) : null),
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
