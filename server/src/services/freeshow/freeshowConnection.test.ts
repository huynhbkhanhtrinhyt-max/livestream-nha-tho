import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SNAPSHOT_MIN_GAP_MS, SNAPSHOT_SETTLE_MS } from './freeshowSnapshot'
import { createFreeshowConnection, REJOIN_MS } from './freeshowConnection'
import { CONFIRM_MS, PROGRESS_POLL_MS } from './freeshowPoll'
import type { FreeshowSocket, FreeshowStatus } from './freeshowConnection'
import type { FreeshowSlideInfo } from './freeshowSlide'

type Listener = (...args: unknown[]) => void

function fakeSocket() {
  const listeners = new Map<string, Listener>()
  const sent: { channel: string; data: unknown }[] = []
  const socket: FreeshowSocket = {
    id: 'sock1',
    on: (event, listener) => void listeners.set(event, listener),
    emit: (_event, payload) => {
      const { channel, data } = payload as { channel: string; data: unknown }
      sent.push({ channel, data })
    },
    close: vi.fn(),
  }
  return {
    socket,
    sent,
    fire: (event: string, ...args: unknown[]) => listeners.get(event)?.(...args),
    stage: (channel: string, data: unknown) => listeners.get('STAGE')?.({ channel, data }),
    channels: () => sent.map((s) => s.channel),
  }
}

const SHOW = {
  name: 'Bài A',
  category: 'song',
  slides: { s1: { group: 'verse', items: [{ lines: [{ text: [{ value: 'Lời 1' }] }] }] } },
  layouts: { L: { slides: [{ id: 's1' }] } },
}

describe('freeshowConnection', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  function setup() {
    const fake = fakeSocket()
    const statuses: FreeshowStatus[] = []
    const slides: FreeshowSlideInfo[] = []
    const frames: Buffer[] = []
    let clock = 0
    const conn = createFreeshowConnection({
      host: '10.0.0.5',
      createSocket: () => fake.socket,
      onStatus: (s) => statuses.push(s),
      onSlide: (i) => slides.push(i),
      onFrame: (f) => frames.push(f),
      now: () => clock,
    })
    return { fake, conn, statuses, slides, frames, tick: (ms: number) => void (clock += ms) }
  }

  it('nối xong thì xin LAYOUTS, chọn layout không mật khẩu rồi online', () => {
    const { fake, statuses } = setup()
    fake.fire('connect')
    expect(fake.channels()).toEqual(['LAYOUTS'])
    fake.stage('LAYOUTS', [{ id: 'a', name: 'A', password: true }, { id: 'b', name: 'B', password: false }])
    expect(fake.sent[1]).toEqual({ channel: 'LAYOUT', data: { id: 'b', password: '' } })
    expect(statuses).toEqual(['online'])
  })

  it('mọi layout có mật khẩu hoặc không có layout thì locked', () => {
    const a = setup()
    a.fake.fire('connect')
    a.fake.stage('LAYOUTS', [{ id: 'a', password: true }])
    expect(a.statuses).toEqual(['locked'])
    const b = setup()
    b.fake.fire('connect')
    b.fake.stage('LAYOUTS', [])
    expect(b.statuses).toEqual(['locked'])
  })

  it('OUT trống báo index null', () => {
    const { fake, slides } = setup()
    fake.fire('connect')
    fake.stage('OUT', { id: 'default', out: { slide: null } })
    expect(slides).toHaveLength(1)
    expect(slides[0]).toMatchObject({ index: null, text: '' })
    fake.stage('OUT', { id: 'default', out: { slide: null } })
    expect(slides).toHaveLength(1)
  })

  it('OUT có slide: xin SHOW_DATA (không xin dồn), trong lúc chờ báo slide trống rồi báo chữ', () => {
    const { fake, slides } = setup()
    fake.fire('connect')
    const out = { id: 'default', out: { slide: { id: 'show1', layout: 'L', index: 0 } } }
    fake.stage('OUT', out)
    fake.stage('OUT', out)
    expect(fake.sent.filter((s) => s.channel === 'SHOW_DATA')).toEqual([{ channel: 'SHOW_DATA', data: { id: 'show1' } }])
    // Chưa có dữ liệu show: báo trống để chữ của show trước không đứng lại trên hình.
    expect(slides).toEqual([expect.objectContaining({ text: '', index: null })])
    fake.stage('SHOW_DATA', { id: 'show1', show: SHOW })
    expect(slides).toHaveLength(2)
    expect(slides[1]).toMatchObject({ text: 'Lời 1', index: 1, total: 1, showName: 'Bài A', group: 'verse' })
  })

  it('dữ liệu show hỏng: vẫn trống (không giữ chữ cũ); quá 3 giây đổi slide thì xin lại', () => {
    const { fake, slides, tick } = setup()
    fake.fire('connect')
    fake.stage('OUT', { id: 'default', out: { slide: { id: 'show1', layout: 'L', index: 0 } } })
    fake.stage('SHOW_DATA', { id: 'show1', show: 'hỏng' })
    expect(slides).toEqual([expect.objectContaining({ index: null })])
    tick(3_001)
    fake.stage('OUT', { id: 'default', out: { slide: { id: 'show1', layout: 'L', index: 0 } } })
    expect(fake.sent.filter((s) => s.channel === 'SHOW_DATA')).toHaveLength(2)
  })

  it('chỉ có video nền, không có slide: vẫn báo đang chiếu; tắt nền thì báo trống (25/12)', () => {
    const { fake, slides } = setup()
    fake.fire('connect')
    fake.stage('OUT', { id: 'default', out: { background: { path: 'C:\\nen.mp4', type: 'video' } } })
    expect(slides.at(-1)).toMatchObject({ index: null, text: '', showing: true })
    fake.stage('OUT', { id: 'default', out: { background: null } })
    expect(slides.at(-1)).toMatchObject({ index: null, showing: false })
    expect(slides).toHaveLength(2)
  })

  it('bỏ qua dữ liệu lạ mà không sập', () => {
    const { fake, slides } = setup()
    fake.fire('connect')
    expect(() => {
      fake.stage('OUT', 42)
      fake.stage('SHOW_DATA', { nope: 1 })
      fake.stage('LAYOUTS', 'x')
      fake.fire('STAGE', null)
    }).not.toThrow()
    expect(slides).toHaveLength(0)
  })

  it('mất kết nối thì offline, nối lại thì xin LAYOUTS lại', () => {
    const { fake, statuses } = setup()
    fake.fire('connect')
    fake.stage('LAYOUTS', [{ id: 'b', password: false }])
    fake.fire('disconnect')
    fake.fire('connect')
    expect(statuses).toEqual(['online', 'offline'])
    expect(fake.channels().filter((c) => c === 'LAYOUTS')).toHaveLength(2)
  })

  it('wifi chớp rồi nối lại: lời đang chiếu không tắt trong lúc chờ dữ liệu bài (sửa 24/12)', () => {
    const { fake, slides } = setup()
    const out = { id: 'default', out: { slide: { id: 'show1', layout: 'L', index: 0 } } }
    fake.fire('connect')
    fake.stage('SHOW_DATA', { id: 'show1', show: SHOW })
    fake.stage('OUT', out)
    expect(slides.at(-1)).toMatchObject({ text: 'Lời 1' })
    const before = slides.length
    fake.fire('disconnect', 'transport close')
    fake.fire('connect')
    fake.stage('OUT', out) // chưa có SHOW_DATA mới
    expect(slides.slice(before).some((slide) => slide.index === null)).toBe(false)
    expect(slides.at(-1)).toMatchObject({ text: 'Lời 1' })
    expect(fake.channels().filter((c) => c === 'SHOW_DATA')).toHaveLength(1) // vẫn xin lại, phòng khi bài vừa được sửa
  })

  it('FreeShow chủ động ngắt máy này: tự nối lại (socket.io không tự làm việc này), đóng rồi thì thôi', () => {
    const { fake, conn } = setup()
    const connect = vi.fn()
    fake.socket.connect = connect
    fake.fire('connect')
    fake.fire('disconnect', 'transport close')
    vi.advanceTimersByTime(10_000)
    expect(connect).not.toHaveBeenCalled() // mất mạng thì socket.io tự lo
    fake.fire('disconnect', 'io server disconnect')
    vi.advanceTimersByTime(REJOIN_MS)
    expect(connect).toHaveBeenCalledOnce()
    fake.fire('disconnect', 'io server disconnect')
    conn.close()
    vi.advanceTimersByTime(REJOIN_MS)
    expect(connect).toHaveBeenCalledOnce()
  })

  it('đổi slide trong cùng bài: câu hỏi nhẹ báo là đổi lời ngay, không chờ OUT (lỗi trễ dồn 23/12)', () => {
    const { fake, slides } = setup()
    const count = (channel: string) => fake.channels().filter((c) => c === channel).length
    const show = {
      ...SHOW,
      slides: { ...SHOW.slides, s2: { group: 'chorus', items: [{ lines: [{ text: [{ value: 'Lời 2' }] }] }] } },
      layouts: { L: { slides: [{ id: 's1' }, { id: 's2' }] } },
    }
    const progress = (currentShowSlide: number) => ({ progress: { currentShowSlide, slidesLength: 2, layoutGroups: ['V', 'C'], currentProjectIndexes: [] } })
    fake.fire('connect')
    fake.stage('LAYOUTS', [{ id: 'b', password: false }])
    fake.stage('SHOW_DATA', { id: 'show1', show })
    fake.stage('OUT', { id: 'out1', out: { slide: { id: 'show1', layout: 'L', index: 0 } } })
    fake.stage('REQUEST_PROGRESS', progress(0))
    expect(slides.at(-1)).toMatchObject({ text: 'Lời 1' })
    const asked = count('OUT')
    vi.advanceTimersByTime(PROGRESS_POLL_MS)
    expect(fake.sent.at(-1)).toEqual({ channel: 'REQUEST_PROGRESS', data: { outputId: 'out1' } })
    fake.stage('REQUEST_PROGRESS', progress(1))
    expect(slides.at(-1)).toMatchObject({ text: 'Lời 2', index: 2 })
    expect(count('OUT')).toBe(asked)
    vi.advanceTimersByTime(CONFIRM_MS)
    expect(count('OUT')).toBe(asked + 1)
    expect(count('SHOW_DATA')).toBe(0) // FreeShow đã gửi kèm OUT
  })

  it('OUT y hệt lần trước thì không chụp ảnh lại; đổi slide thì chụp; mất kết nối thì thôi hỏi', () => {
    const { fake, conn } = setup()
    const count = (channel: string) => fake.channels().filter((c) => c === channel).length
    const out = (index: number) => ({ id: 'out1', out: { slide: { id: 'show1', layout: 'L', index } } })
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])
    fake.fire('connect')
    fake.stage('OUT_SLIDE_CACHE', {})
    expect(count('OUT') + count('REQUEST_PROGRESS')).toBe(0) // chưa chọn layout
    fake.stage('LAYOUTS', [{ id: 'b', password: false }])
    conn.setFrames(true)
    expect(count('OUT')).toBe(1)
    fake.stage('OUT', out(0))
    expect(count('OUTPUT_FRAME')).toBe(1)
    fake.stage('OUTPUT_FRAME', { frame: `data:image/png;base64,${png.toString('base64')}` })
    vi.advanceTimersByTime(SNAPSHOT_MIN_GAP_MS)
    fake.stage('OUT', out(0)) // trả lời lần hỏi định kỳ, slide không đổi
    vi.advanceTimersByTime(SNAPSHOT_SETTLE_MS)
    expect(count('OUTPUT_FRAME')).toBe(1)
    fake.stage('OUT', out(1))
    vi.advanceTimersByTime(SNAPSHOT_SETTLE_MS)
    expect(count('OUTPUT_FRAME')).toBe(2)
    fake.fire('disconnect')
    const asked = count('OUT') + count('REQUEST_PROGRESS')
    vi.advanceTimersByTime(60_000)
    expect(count('OUT') + count('REQUEST_PROGRESS')).toBe(asked)
  })

  it('bật ảnh: chụp từng tấm (OUTPUT_FRAME), không đăng ký nhận liên tục; đổi slide thì chụp khi chuyển xong; tắt thì thôi', () => {
    const { fake, conn, frames } = setup()
    const count = (channel: string) => fake.channels().filter((c) => c === channel).length
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])
    fake.fire('connect')
    conn.setFrames(true)
    expect(count('OUTPUT_FRAME')).toBe(0) // chưa biết cửa sổ trình chiếu nào
    fake.stage('OUT', { id: 'out1', out: { slide: null } })
    expect(fake.sent.at(-1)).toEqual({ channel: 'OUTPUT_FRAME', data: { outputId: 'out1' } })
    fake.stage('OUTPUT_FRAME', { frame: `data:image/png;base64,${png.toString('base64')}` })
    expect(frames).toEqual([png])
    vi.advanceTimersByTime(SNAPSHOT_MIN_GAP_MS)
    fake.stage('OUT', { id: 'out1', out: { slide: { id: 'show', layout: 'L', index: 0 } } })
    vi.advanceTimersByTime(SNAPSHOT_SETTLE_MS - 1)
    expect(count('OUTPUT_FRAME')).toBe(1)
    vi.advanceTimersByTime(1)
    expect(count('OUTPUT_FRAME')).toBe(2)
    conn.setFrames(false)
    vi.advanceTimersByTime(60_000)
    expect(count('OUTPUT_FRAME')).toBe(2)
    expect(count('STREAM_SUBSCRIBE')).toBe(0)
  })
})
