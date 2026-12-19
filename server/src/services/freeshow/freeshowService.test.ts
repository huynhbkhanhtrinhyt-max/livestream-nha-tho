import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFreeshowService } from './freeshowService'
import type { FreeshowSocket, FreeshowStatus } from './freeshowService'

type Listener = (...args: unknown[]) => void

function setup(open: string[], localIps: string[] = ['192.168.1.20'], neighbors: string[] = []) {
  const sockets = new Map<string, { listeners: Map<string, Listener>; closed: boolean; sent: string[] }>()
  const createSocket = (url: string): FreeshowSocket => {
    const host = new URL(url).hostname
    const rec = { listeners: new Map<string, Listener>(), closed: false, sent: [] as string[] }
    sockets.set(host, rec)
    return {
      on: (event, l) => void rec.listeners.set(event, l),
      emit: (_e, payload) => void rec.sent.push((payload as { channel: string }).channel),
      close: () => void (rec.closed = true),
    }
  }
  const hostEvents: [string, string, FreeshowStatus][] = []
  const service = createFreeshowService({
    getLocalIps: () => localIps,
    getNeighbors: async () => neighbors,
    onHost: (h, n, s) => hostEvents.push([h, n, s]),
    onSlide: vi.fn(),
    onFrame: vi.fn(),
    probe: async (ip) => open.includes(ip),
    createSocket,
    reverseName: async (ip) => (ip === '192.168.1.30' ? 'laptop-hat' : null),
    scanEveryMs: 1000,
  })
  return { service, sockets, hostEvents }
}

describe('freeshowService', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('scan: đặt tên Máy chính, tên reverse DNS, rồi IP', async () => {
    const { service, hostEvents } = setup(['127.0.0.1', '192.168.1.30', '192.168.1.31'])
    expect(await service.scan()).toBe(3)
    expect(hostEvents).toEqual([
      ['127.0.0.1', 'Máy chính', 'offline'],
      ['192.168.1.30', 'laptop-hat', 'offline'],
      ['192.168.1.31', '192.168.1.31', 'offline'],
    ])
  })

  it('đổi trạng thái của socket thì onHost báo lại', async () => {
    const { service, sockets, hostEvents } = setup(['127.0.0.1'])
    await service.scan()
    const rec = sockets.get('127.0.0.1')
    rec?.listeners.get('connect')?.()
    rec?.listeners.get('STAGE')?.({ channel: 'LAYOUTS', data: [{ id: 'a', password: false }] })
    rec?.listeners.get('disconnect')?.()
    expect(hostEvents.map((e) => e[2])).toEqual(['offline', 'online', 'offline'])
  })

  it('bỏ IP LAN của chính máy khi đã thấy 127.0.0.1', async () => {
    const { service, sockets } = setup(['127.0.0.1', '192.168.1.20'])
    await service.scan()
    expect([...sockets.keys()]).toEqual(['127.0.0.1'])
  })

  it('quét lại không tạo kết nối trùng và không xoá máy đã thấy', async () => {
    const open = ['192.168.1.30']
    const { service, sockets } = setup(open)
    await service.scan()
    open.length = 0
    expect(await service.scan()).toBe(1)
    expect(sockets.size).toBe(1)
    expect(sockets.get('192.168.1.30')?.closed).toBe(false)
  })

  it('start quét ngay rồi quét lại theo hẹn giờ; stop đóng mọi kết nối', async () => {
    const open: string[] = ['192.168.1.30']
    const { service, sockets } = setup(open)
    service.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(sockets.has('192.168.1.30')).toBe(true)
    open.push('192.168.1.31')
    await vi.advanceTimersByTimeAsync(1100)
    expect(sockets.has('192.168.1.31')).toBe(true)
    await service.stop()
    expect([...sockets.values()].every((s) => s.closed)).toBe(true)
    open.push('192.168.1.32')
    await vi.advanceTimersByTimeAsync(5000)
    expect(sockets.has('192.168.1.32')).toBe(false)
  })

  it('isScanning true trong lúc quét', async () => {
    const { service } = setup(['127.0.0.1'])
    const p = service.scan()
    expect(service.isScanning()).toBe(true)
    await p
    expect(service.isScanning()).toBe(false)
  })

  it('setFrames chuyển xuống kết nối đúng máy; máy lạ thì bỏ qua', async () => {
    const { service, sockets } = setup(['127.0.0.1'])
    await service.scan()
    const rec = sockets.get('127.0.0.1')
    rec?.listeners.get('connect')?.()
    rec?.listeners.get('STAGE')?.({ channel: 'OUT', data: { id: 'default', out: { slide: null } } })
    service.setFrames('127.0.0.1', true)
    service.setFrames('9.9.9.9', true)
    expect(rec?.sent).toContain('STREAM_SUBSCRIBE')
  })
})
