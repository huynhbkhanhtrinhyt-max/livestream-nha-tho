import { describe, expect, it, vi } from 'vitest'
import { createMediamtxSessions, sessionIdsOnPath } from './mediamtxSessions'

// Dạng item thật của MediaMTX v1.22.1 (rút gọn)
const ITEMS = [
  { id: 'a1', state: 'publish', path: 'cam1', inboundBytes: 100 },
  { id: 'b2', state: 'read', path: 'cam1' },
  { id: 'c3', state: 'publish', path: 'cam2' },
  { id: 'd4', state: 'publish', path: 'live' },
  { nonsense: true },
]

function fakeFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  const calls: Array<{ url: string; method: string }> = []
  const fn = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    calls.push({ url, method: init?.method ?? 'GET' })
    return handler(url, init)
  })
  return { fetchFn: fn as unknown as typeof fetch, calls }
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

describe('sessionIdsOnPath', () => {
  it('chỉ lấy phiên đúng path, bỏ item lạ', () => {
    expect(sessionIdsOnPath(ITEMS, 'cam1')).toEqual(['a1', 'b2'])
    expect(sessionIdsOnPath(ITEMS, 'cam5')).toEqual([])
  })
})

describe('mediamtxSessions.kickPath', () => {
  it('đá mọi phiên của path đó, không đụng path khác', async () => {
    const { fetchFn, calls } = fakeFetch((url) => (url.endsWith('/list') ? json({ items: ITEMS }) : json({})))
    const sessions = createMediamtxSessions({ apiUrl: 'http://127.0.0.1:9997/', fetchFn })
    expect(await sessions.kickPath('cam1')).toBe(2)
    expect(calls).toEqual([
      { url: 'http://127.0.0.1:9997/v3/webrtcsessions/list', method: 'GET' },
      { url: 'http://127.0.0.1:9997/v3/webrtcsessions/kick/a1', method: 'POST' },
      { url: 'http://127.0.0.1:9997/v3/webrtcsessions/kick/b2', method: 'POST' },
    ])
  })

  it('phiên đã tự đóng (404) coi như xong; 1 phiên lỗi vẫn đá tiếp phiên sau', async () => {
    const { fetchFn } = fakeFetch((url) => {
      if (url.endsWith('/list')) return json({ items: ITEMS })
      if (url.endsWith('/a1')) throw new Error('ECONNRESET')
      return json({ status: 'error', error: 'session not found' }, 404)
    })
    const sessions = createMediamtxSessions({ apiUrl: 'http://127.0.0.1:9997', fetchFn })
    expect(await sessions.kickPath('cam1')).toBe(1)
  })

  it('MediaMTX tắt hoặc trả lỗi thì trả 0, không ném', async () => {
    const down = fakeFetch(() => {
      throw new Error('ECONNREFUSED')
    })
    expect(await createMediamtxSessions({ apiUrl: 'http://127.0.0.1:9997', fetchFn: down.fetchFn }).kickPath('cam1')).toBe(0)
    const broken = fakeFetch(() => json({ error: 'x' }, 500))
    expect(await createMediamtxSessions({ apiUrl: 'http://127.0.0.1:9997', fetchFn: broken.fetchFn }).kickPath('cam1')).toBe(0)
    expect(broken.calls).toHaveLength(1)
  })
})
