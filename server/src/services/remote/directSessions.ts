// Phiên nối thẳng của từng người xem từ xa (Daniel chốt 24/12): chuyển lời mời WebRTC tới máy chủ hình phụ và đóng phiên khi người đó
// bị cho thoát / rời / đổi link. Hình không đi qua server này nên phải tự đóng, không thì người bị cho thoát vẫn xem tiếp được.
import type { RemoteResolution } from '../../../../shared/protocol'

const OFFER_MAX_MS = 14_000
const SESSION_ID = /^[\w-]{1,64}$/

export interface DirectSessionsDeps {
  /** Địa chỉ máy chủ hình phụ; null = không dùng được. */
  base: () => Promise<string | null>
  isWatching: (token: string) => boolean
  fetchFn?: typeof fetch
}

export function createDirectSessions({ base, isWatching, fetchFn = fetch }: DirectSessionsDeps) {
  const sessions = new Map<string, { id: string; url: string }>()

  async function end(url: string): Promise<void> {
    try {
      await fetchFn(url, { method: 'DELETE', signal: AbortSignal.timeout(3_000) })
    } catch {
      // Máy chủ hình phụ đã tắt: phiên hết theo
    }
  }

  function drop(token: string): void {
    const session = sessions.get(token)
    if (!session) return
    sessions.delete(token)
    void end(session.url)
  }

  return {
    /** Mỗi người 1 phiên: nối lại thì đóng phiên cũ. null = không nối thẳng được, người xem tự dùng đường dự phòng. */
    async open(token: string, resolution: RemoteResolution, offer: string): Promise<{ id: string; answer: string } | null> {
      const address = await base()
      if (!address) return null
      try {
        const res = await fetchFn(`${address}/${resolution}/whep`, {
          method: 'POST', headers: { 'Content-Type': 'application/sdp' }, body: offer, signal: AbortSignal.timeout(OFFER_MAX_MS),
        })
        const answer = await res.text()
        const id = res.headers.get('location')?.split('?')[0].split('/').pop() ?? ''
        if (res.status !== 201 || !SESSION_ID.test(id)) return null
        const url = `${address}/${resolution}/whep/${id}`
        // Bị cho thoát đúng lúc đang nối: không để sót phiên nào.
        if (!isWatching(token)) {
          void end(url)
          return null
        }
        drop(token)
        sessions.set(token, { id, url })
        return { id, answer }
      } catch {
        return null
      }
    },
    /** Người xem tự đóng. Lời đóng của phiên cũ tới trễ thì bỏ qua, không đóng nhầm phiên mới. */
    close(token: string, id: string): void {
      if (sessions.get(token)?.id === id) drop(token)
    },
    /** Gọi mỗi khi danh sách người xem đổi: ai không còn được xem thì cắt hình ngay. */
    sweep(): void {
      for (const token of [...sessions.keys()]) if (!isWatching(token)) drop(token)
    },
    count: (): number => sessions.size,
  }
}

export type DirectSessions = ReturnType<typeof createDirectSessions>
