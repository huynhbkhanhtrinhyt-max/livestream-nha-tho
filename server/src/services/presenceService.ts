// Danh sách máy đang mở trang xem live. Theo TỪNG KẾT NỐI WebSocket, không theo tvId (2 máy có thể trùng tên).
import type { PlaybackMode, PlayerState, TvPresence, ViewerHello } from '../../../shared/protocol'

export type ViewerIntro = Omit<ViewerHello, 'type'>

const byName = (a: TvPresence, b: TvPresence) =>
  a.tvName.localeCompare(b.tvName, 'vi', { numeric: true, sensitivity: 'base' }) || a.connectedAt - b.connectedAt

export function createPresenceService(now: () => number = Date.now) {
  const viewers = new Map<string, TvPresence>()

  return {
    /** Máy vừa chào (viewer:hello). Chào lại trên cùng kết nối thì chỉ đổi tên/thiết bị. */
    join(connId: string, intro: ViewerIntro): TvPresence {
      const existing = viewers.get(connId)
      const presence: TvPresence = existing
        ? { ...existing, tvId: intro.tvId, tvName: intro.tvName, device: intro.device }
        : { ...intro, playback: 'none', state: 'idle', connectedAt: now() }
      viewers.set(connId, presence)
      return presence
    },

    /** Cập nhật trạng thái phát. Trả về true nếu có thay đổi (để đẩy dashboard). */
    update(connId: string, playback: PlaybackMode, state: PlayerState): boolean {
      const current = viewers.get(connId)
      if (!current || (current.playback === playback && current.state === state)) return false
      viewers.set(connId, { ...current, playback, state })
      return true
    },

    /** Kết nối đóng. Trả về máy vừa rời (nếu đã chào). */
    leave(connId: string): TvPresence | undefined {
      const current = viewers.get(connId)
      viewers.delete(connId)
      return current
    },

    /** Sắp theo tên (Tầng 2 trước Tầng 10). */
    list(): TvPresence[] {
      return [...viewers.values()].sort(byName)
    },
  }
}

export type PresenceService = ReturnType<typeof createPresenceService>
