// Danh sách máy đang mở trang xem live. Theo TỪNG KẾT NỐI WebSocket, không theo tvId (2 máy có thể trùng tên).
import { VIEWER_LOST_KEEP_MS } from '../../../shared/protocol'
import type { LostViewer, PlaybackMode, PlayerState, StreamVariant, TvPresence, ViewerHello, ViewerQuality } from '../../../shared/protocol'

export type ViewerIntro = Omit<ViewerHello, 'type'>

const byName = (a: TvPresence, b: TvPresence) =>
  a.tvName.localeCompare(b.tvName, 'vi', { numeric: true, sensitivity: 'base' }) || a.connectedAt - b.connectedAt

export function createPresenceService(now: () => number = Date.now) {
  const viewers = new Map<string, TvPresence>()
  /** Máy đang xem được hình thì rớt kết nối: giữ VIEWER_LOST_KEEP_MS để trang điều khiển báo "Mất kết nối". */
  let lostList: LostViewer[] = []

  return {
    /** Máy vừa chào (viewer:hello). Chào lại trên cùng kết nối thì chỉ đổi tên/thiết bị. */
    join(connId: string, intro: ViewerIntro): TvPresence {
      const existing = viewers.get(connId)
      const presence: TvPresence = existing
        ? { ...existing, tvId: intro.tvId, tvName: intro.tvName, device: intro.device }
        : { ...intro, connId, playback: 'none', state: 'idle', quality: null, connectedAt: now() }
      viewers.set(connId, presence)
      lostList = lostList.filter((lost) => lost.tvId !== intro.tvId)
      return presence
    },

    /** Cập nhật trạng thái phát. Trả về true nếu có thay đổi (để đẩy dashboard). `variant`: bản đầy đủ / bản nhẹ 480p. */
    update(
      connId: string,
      playback: PlaybackMode,
      state: PlayerState,
      quality: ViewerQuality | null = null,
      variant: StreamVariant = 'high',
      behind: number | null = null,
    ): boolean {
      const current = viewers.get(connId)
      const nextQuality = state === 'playing' ? quality : null
      const same = current?.playback === playback && current.state === state && current.quality === nextQuality
      const nextBehind = state === 'playing' ? behind : null
      if (!current || (same && (current.variant ?? 'high') === variant && (current.behind ?? null) === nextBehind)) return false
      viewers.set(connId, { ...current, playback, state, quality: nextQuality, variant, behind: nextBehind })
      return true
    },

    /** Kết nối đóng. Trả về máy vừa rời (nếu đã chào). */
    leave(connId: string): TvPresence | undefined {
      const current = viewers.get(connId)
      viewers.delete(connId)
      if (current?.state === 'playing') {
        lostList = [...lostList.filter((lost) => lost.tvId !== current.tvId), { tvId: current.tvId, tvName: current.tvName, lostAt: now() }]
      }
      return current
    },

    /** Máy vừa mất kết nối (còn trong VIEWER_LOST_KEEP_MS), trừ máy đã vào lại. */
    lost(): LostViewer[] {
      const since = now() - VIEWER_LOST_KEEP_MS
      lostList = lostList.filter((lost) => lost.lostAt > since)
      return lostList
    },

    /** Sắp theo tên (Tầng 2 trước Tầng 10). */
    list(): TvPresence[] {
      return [...viewers.values()].sort(byName)
    },
  }
}

export type PresenceService = ReturnType<typeof createPresenceService>
