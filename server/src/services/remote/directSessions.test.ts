import { describe, expect, it, vi } from 'vitest'
import { createDirectSessions } from './directSessions'

const BASE = 'http://127.0.0.1:50001'

function setup() {
  let next = 0
  const watching = new Set(['an', 'binh'])
  const calls: string[] = []
  const fetchFn = vi.fn(async (url: unknown, init?: RequestInit) => {
    calls.push(`${init?.method} ${String(url).replace(BASE, '')}`)
    if (init?.method === 'DELETE') return new Response(null, { status: 200 })
    next += 1
    return new Response('v=0 tra loi', { status: 201, headers: { location: `/1080/whep/phien-${next}` } })
  })
  const base = vi.fn(async (): Promise<string | null> => BASE)
  const sessions = createDirectSessions({ base, isWatching: (token) => watching.has(token), fetchFn: fetchFn as unknown as typeof fetch })
  return { sessions, watching, calls, fetchFn, base }
}

describe('phiên nối thẳng của người xem từ xa', () => {
  it('chuyển lời mời tới đúng độ nét, nối lại thì đóng phiên cũ', async () => {
    const { sessions, calls } = setup()
    expect(await sessions.open('an', '1080', 'moi')).toEqual({ id: 'phien-1', answer: 'v=0 tra loi' })
    await sessions.open('an', '480', 'moi')
    expect(calls).toEqual(['POST /1080/whep', 'POST /480/whep', 'DELETE /1080/whep/phien-1'])
    expect(sessions.count()).toBe(1)
  })

  it('bị cho thoát / đổi link: cắt hình ngay, người khác không sao', async () => {
    const { sessions, watching, calls } = setup()
    await sessions.open('an', '1080', 'moi')
    await sessions.open('binh', '1080', 'moi')
    watching.delete('an')
    sessions.sweep()
    expect(calls.filter((call) => call.startsWith('DELETE'))).toEqual(['DELETE /1080/whep/phien-1'])
    expect(sessions.count()).toBe(1)
  })

  it('bị cho thoát đúng lúc đang nối thì không để sót phiên', async () => {
    const { sessions, watching, calls, base } = setup()
    base.mockImplementationOnce(async () => {
      watching.delete('an')
      return BASE
    })
    expect(await sessions.open('an', '1080', 'moi')).toBeNull()
    expect(calls).toEqual(['POST /1080/whep', 'DELETE /1080/whep/phien-1'])
    expect(sessions.count()).toBe(0)
  })

  it('lời đóng của phiên cũ tới trễ không đóng nhầm phiên mới', async () => {
    const { sessions } = setup()
    const first = await sessions.open('an', '1080', 'moi')
    const second = await sessions.open('an', '1080', 'moi')
    sessions.close('an', first!.id)
    expect(sessions.count()).toBe(1)
    sessions.close('an', second!.id)
    expect(sessions.count()).toBe(0)
  })

  it('máy chủ hình phụ không chạy, báo lỗi hay không trả lời: null để dùng đường dự phòng', async () => {
    const { sessions, base, fetchFn } = setup()
    base.mockResolvedValueOnce(null)
    expect(await sessions.open('an', '1080', 'moi')).toBeNull()
    fetchFn.mockResolvedValueOnce(new Response('khong co hinh', { status: 404 }))
    expect(await sessions.open('an', '1080', 'moi')).toBeNull()
    fetchFn.mockRejectedValueOnce(new Error('het gio'))
    expect(await sessions.open('an', '1080', 'moi')).toBeNull()
    expect(sessions.count()).toBe(0)
  })
})
