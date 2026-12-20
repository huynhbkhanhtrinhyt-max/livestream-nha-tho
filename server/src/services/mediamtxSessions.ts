// Xoá điện thoại làm camera: điện thoại đó còn gửi hình thì phiên WebRTC của nó vẫn nằm trong path camN, mà điện
// thoại thêm sau dùng lại camN nên sẽ hiện hình của máy cũ. Đá mọi phiên trên path đó ra khỏi MediaMTX.
// Đã thử với MediaMTX v1.22.1 (20/12): GET /v3/webrtcsessions/list (item có id, path, state) và
// POST /v3/webrtcsessions/kick/{id} (200; phiên không còn thì 404 "session not found").
import { z } from 'zod'
import { log } from '../lib/log'

const REQUEST_TIMEOUT_MS = 1500
const sessionSchema = z.object({ id: z.string(), path: z.string() })
const sessionListSchema = z.object({ items: z.array(z.unknown()) })

export interface MediamtxSessionsDeps {
  /** vd http://127.0.0.1:9997 (env MEDIAMTX_API) */
  apiUrl: string
  fetchFn?: typeof fetch
}

/** Mã các phiên đang ở `path` (bỏ qua item không đọc được). */
export function sessionIdsOnPath(items: unknown[], path: string): string[] {
  return items.flatMap((raw) => {
    const parsed = sessionSchema.safeParse(raw)
    return parsed.success && parsed.data.path === path ? [parsed.data.id] : []
  })
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createMediamtxSessions({ apiUrl, fetchFn = fetch }: MediamtxSessionsDeps) {
  const base = apiUrl.replace(/\/+$/, '')

  async function kick(id: string): Promise<boolean> {
    try {
      const res = await fetchFn(`${base}/v3/webrtcsessions/kick/${encodeURIComponent(id)}`, {
        method: 'POST',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
      // 404: phiên đã tự đóng
      if (res.ok || res.status === 404) return true
      log.warn(`Máy chủ hình không ngắt được phiên ${id}: mã ${res.status}`)
    } catch (error) {
      log.warn(`Máy chủ hình không ngắt được phiên ${id}: ${messageOf(error)}`)
    }
    return false
  }

  return {
    /** Đá mọi phiên WebRTC trên `path`. Không bao giờ ném (lỗi chỉ ghi log). Trả về số phiên đã ngắt. */
    async kickPath(path: string): Promise<number> {
      let ids: string[]
      try {
        const res = await fetchFn(`${base}/v3/webrtcsessions/list`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
        if (!res.ok) throw new Error(`mã ${res.status}`)
        ids = sessionIdsOnPath(sessionListSchema.parse(await res.json()).items, path)
      } catch (error) {
        log.warn(`Chưa ngắt được hình cũ của ${path} trong máy chủ hình: ${messageOf(error)}`)
        return 0
      }
      let kicked = 0
      for (const id of ids) if (await kick(id)) kicked++
      if (kicked > 0) log.info(`Đã ngắt ${kicked} phiên hình cũ của ${path}`)
      return kicked
    },
  }
}

export type MediamtxSessions = ReturnType<typeof createMediamtxSessions>
