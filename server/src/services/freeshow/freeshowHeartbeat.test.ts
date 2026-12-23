import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFreeshowConnection, type FreeshowSocket } from './freeshowConnection'
import { BUSY_MAX_SKIPS, HEARTBEAT_MS } from './freeshowHeartbeat'

type Listener = (...args: unknown[]) => void

function setup() {
  const listeners = new Map<string, Listener>()
  const sent: string[] = [] // không tính các lần hỏi slide (freeshowPoll), đếm riêng ở outs
  const outs = { count: 0 }
  const socket: FreeshowSocket = {
    on: (event, l) => void listeners.set(event, l),
    emit: (_e, payload) => {
      const { channel } = payload as { channel: string }
      if (channel === 'OUT' || channel === 'REQUEST_PROGRESS') outs.count++
      else sent.push(channel)
    },
    close: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
  }
  const conn = createFreeshowConnection({ host: '10.0.0.5', createSocket: () => socket, onStatus: vi.fn(), onSlide: vi.fn(), onFrame: vi.fn() })
  const fire = (event: string, ...args: unknown[]) => listeners.get(event)?.(...args)
  const layouts = () => fire('STAGE', { channel: 'LAYOUTS', data: [{ id: 'b', password: false }] })
  return { socket, sent, outs, fire, layouts, conn }
}

describe('freeshow hỏi thăm kết nối', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('FreeShow trả lời thì giữ kết nối (không chọn lại layout); im quá hạn thì nối lại', () => {
    const { socket, sent, fire, layouts } = setup()
    fire('connect')
    layouts()
    vi.advanceTimersByTime(HEARTBEAT_MS)
    expect(sent).toEqual(['LAYOUTS', 'LAYOUT', 'LAYOUTS'])
    layouts()
    vi.advanceTimersByTime(HEARTBEAT_MS)
    expect(sent.filter((c) => c === 'LAYOUT')).toHaveLength(1)
    expect(socket.disconnect).not.toHaveBeenCalled()
    vi.advanceTimersByTime(HEARTBEAT_MS)
    expect(socket.disconnect).toHaveBeenCalledOnce()
    expect(socket.connect).toHaveBeenCalledOnce()
  })

  it('đang chờ ảnh chụp (ảnh lớn qua wifi chậm) thì chờ thêm, nhưng có giới hạn: treo thật vẫn nối lại', () => {
    const { socket, fire, layouts, conn } = setup()
    fire('connect')
    layouts()
    fire('STAGE', { channel: 'OUT', data: { id: 'out1', out: { slide: null } } })
    conn.setFrames(true) // gửi OUTPUT_FRAME, chờ ảnh
    vi.advanceTimersByTime(HEARTBEAT_MS * 2) // lượt 1 hỏi, lượt 2 lẽ ra nối lại nhưng đang tải ảnh
    expect(socket.disconnect).not.toHaveBeenCalled()
    vi.advanceTimersByTime(HEARTBEAT_MS * (BUSY_MAX_SKIPS + 1))
    expect(socket.disconnect).toHaveBeenCalledOnce()
  })

  it('mất kết nối thì ngừng hỏi thăm; nối lại thì chọn layout lại', () => {
    const { sent, fire, layouts } = setup()
    fire('connect')
    layouts()
    fire('disconnect')
    vi.advanceTimersByTime(HEARTBEAT_MS * 3)
    expect(sent).toEqual(['LAYOUTS', 'LAYOUT'])
    fire('connect')
    layouts()
    expect(sent).toEqual(['LAYOUTS', 'LAYOUT', 'LAYOUTS', 'LAYOUT'])
  })

  it('close: đóng socket, ngừng hỏi thăm và ngừng hỏi slide', () => {
    const { socket, sent, outs, fire, layouts, conn } = setup()
    fire('connect')
    layouts()
    conn.close()
    const asked = outs.count
    vi.advanceTimersByTime(HEARTBEAT_MS * 3)
    expect(socket.close).toHaveBeenCalled()
    expect(sent).toEqual(['LAYOUTS', 'LAYOUT'])
    expect(outs.count).toBe(asked)
  })
})
