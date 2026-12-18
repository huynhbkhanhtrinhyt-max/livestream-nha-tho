import { describe, expect, it, vi } from 'vitest'
import { createMediamtxService } from './mediamtxService'

// Dữ liệu theo đúng dạng MediaMTX v1.22.1 trả về (đã thử thật, rút gọn).
const item = (name: string, online: boolean, inboundBytes = 0, readerCount = 0) => ({
  name,
  available: online,
  online,
  inboundBytes,
  readerCount,
  ready: online,
  bytesReceived: inboundBytes,
  readers: [],
})

type Reply = { items: unknown[] } | 'error' | 'http500'

function fakeApi(replies: Reply[], sessions: unknown[] = []) {
  let index = 0
  const fetchFn = vi.fn(async (url: string) => {
    if (url.includes('/v3/webrtcsessions/list')) return new Response(JSON.stringify({ items: sessions }), { status: 200 })
    const reply = replies[Math.min(index++, replies.length - 1)]
    if (reply === 'error') throw new Error('ECONNREFUSED')
    if (reply === 'http500') return new Response('lỗi', { status: 500 })
    return new Response(JSON.stringify(reply), { status: 200 })
  })
  return fetchFn as unknown as typeof fetch
}

function setup(replies: Reply[]) {
  let clock = 0
  const service = createMediamtxService({ apiUrl: 'http://mtx', fetchFn: fakeApi(replies), now: () => clock })
  return { service, tick: (ms: number) => (clock += ms) }
}

describe('mediamtxService', () => {
  it('có hình khi path "live" online; tính bitrate từ số byte nhận được', async () => {
    const { service, tick } = setup([
      { items: [item('live', true, 1_000_000, 1), item('live-aac', false)] },
      { items: [item('live', true, 1_875_000, 3), item('live-aac', true)] },
    ])
    expect(await service.refresh()).toMatchObject({ mediamtxUp: true, online: true, aacReady: false, bitrateKbps: 0, readers: 1 })
    tick(2000)
    // 875 000 byte trong 2 giây = 3 500 kbps
    expect(await service.refresh()).toMatchObject({ online: true, aacReady: true, bitrateKbps: 3500, readers: 3 })
  })

  it('đọc được trường cũ (ready, bytesReceived, readers) của bản MediaMTX trước', async () => {
    const old = { name: 'live', ready: true, bytesReceived: 10, readers: [{}, {}] }
    const { service } = setup([{ items: [old] }])
    expect(await service.refresh()).toMatchObject({ online: true, readers: 2 })
  })

  it('lỗi 1 lần thì giữ trạng thái cũ; lỗi 2 lần liền mới coi là MediaMTX đã tắt', async () => {
    const { service } = setup([{ items: [item('live', true, 5)] }, 'error', 'http500', { items: [item('live', false)] }])
    await service.refresh()
    expect((await service.refresh()).online).toBe(true)
    expect(await service.refresh()).toMatchObject({ mediamtxUp: false, online: false, aacReady: false })
    expect(await service.refresh()).toMatchObject({ mediamtxUp: true, online: false })
  })

  it('chỉ báo sự kiện khi có hình ↔ mất hình', async () => {
    const { service } = setup([
      { items: [item('live', false)] },
      { items: [item('live', true, 100)] },
      { items: [item('live', true, 200)] },
      { items: [item('live', false)] },
    ])
    const online = vi.fn()
    const change = vi.fn()
    service.onOnline(online)
    service.onChange(change)
    for (let i = 0; i < 4; i++) await service.refresh()
    expect(online.mock.calls).toEqual([[true], [false]])
    // lần 1: MediaMTX từ "tắt" sang "bật"; lần 2: có hình; lần 4: mất hình
    expect(change).toHaveBeenCalledTimes(3)
  })

  it('start() hỏi lại mỗi 2 giây, stop() thì thôi', async () => {
    vi.useFakeTimers()
    try {
      const fetchFn = fakeApi([{ items: [item('live', false)] }])
      const service = createMediamtxService({ apiUrl: 'http://mtx', fetchFn })
      service.start()
      await vi.advanceTimersByTimeAsync(0)
      // Mỗi lần hỏi gọi 2 API: paths/list + webrtcsessions/list
      expect(fetchFn).toHaveBeenCalledTimes(2)
      await vi.advanceTimersByTimeAsync(4000)
      expect(fetchFn).toHaveBeenCalledTimes(6)
      service.stop()
      await vi.advanceTimersByTimeAsync(10_000)
      expect(fetchFn).toHaveBeenCalledTimes(6)
    } finally {
      vi.useRealTimers()
    }
  })

  it('báo path yếu khi phiên gửi hình mất nhiều gói', async () => {
    const publish = (packets: number, lost: number) => [
      { id: 's1', state: 'publish', path: 'cam1', inboundRTPPackets: packets, inboundRTPPacketsLost: lost },
    ]
    let sessions = publish(0, 0)
    const fetchFn = vi.fn(async (url: string) => {
      const body = url.includes('webrtcsessions') ? { items: sessions } : { items: [item('cam1', true)] }
      return new Response(JSON.stringify(body), { status: 200 })
    })
    const service = createMediamtxService({ apiUrl: 'http://mtx', fetchFn: fetchFn as unknown as typeof fetch })
    expect((await service.refresh()).weakPaths).toEqual([])
    sessions = publish(1000, 200)
    expect((await service.refresh()).weakPaths).toEqual(['cam1'])
  })
})
