import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFreeshowConnection, decodeJpeg, FRAME_QUIET_MS } from './freeshowConnection'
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
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])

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

  it('setFrames: đăng ký, giữ mỗi 3 giây, huỷ khi tắt', () => {
    const { fake, conn } = setup()
    fake.fire('connect')
    fake.stage('OUT', { id: 'default', out: { slide: null } })
    conn.setFrames(true)
    expect(fake.channels().filter((c) => c === 'STREAM_SUBSCRIBE')).toHaveLength(1)
    vi.advanceTimersByTime(6000)
    expect(fake.channels().filter((c) => c === 'STREAM_SUBSCRIBE')).toHaveLength(3)
    conn.setFrames(false)
    expect(fake.sent.at(-1)).toEqual({ channel: 'STREAM_UNSUBSCRIBE', data: { outputId: 'default' } })
    vi.advanceTimersByTime(6000)
    expect(fake.channels().filter((c) => c === 'STREAM_SUBSCRIBE')).toHaveLength(3)
  })

  it('ảnh: chỉ nhận khi bật, đúng JPEG, lấy ảnh cuối khi FreeShow ngừng gửi (chuyển slide xong)', () => {
    const { fake, conn, frames, tick } = setup()
    fake.fire('connect')
    const frame = (n: number) => ({ id: 'default', jpeg: Buffer.from([0xff, 0xd8, n]), size: 3 })
    fake.stage('STREAM_FRAME', frame(1))
    vi.advanceTimersByTime(FRAME_QUIET_MS)
    expect(frames).toHaveLength(0)
    conn.setFrames(true)
    for (const n of [2, 3, 4]) {
      fake.stage('STREAM_FRAME', frame(n))
      tick(80)
      vi.advanceTimersByTime(80)
    }
    fake.stage('STREAM_FRAME', { jpeg: Buffer.from('khong phai anh').toString('base64') })
    expect(frames).toHaveLength(0)
    vi.advanceTimersByTime(FRAME_QUIET_MS)
    expect(frames).toEqual([Buffer.from([0xff, 0xd8, 4])])
  })

  it('ảnh gửi liên tục (nền video): vẫn báo ảnh mới nhất mỗi giây', () => {
    const { fake, conn, frames, tick } = setup()
    fake.fire('connect')
    conn.setFrames(true)
    for (let i = 0; i < 12; i++) {
      fake.stage('STREAM_FRAME', { jpeg: JPEG })
      tick(100)
      vi.advanceTimersByTime(100)
    }
    expect(frames.length).toBeGreaterThanOrEqual(1)
    expect(frames.length).toBeLessThanOrEqual(2)
  })

  it('hình đứng yên (ảnh y hệt) chỉ báo 1 lần; sang slide mới thì báo lại dù ảnh giống (điệp khúc)', () => {
    const { fake, conn, frames } = setup()
    fake.fire('connect')
    fake.stage('OUT', { out: { slide: { id: 'show', layout: 'L', index: 0 } } })
    conn.setFrames(true)
    for (let i = 0; i < 3; i++) {
      fake.stage('STREAM_FRAME', { jpeg: JPEG })
      vi.advanceTimersByTime(FRAME_QUIET_MS)
    }
    expect(frames).toHaveLength(1)
    fake.stage('OUT', { out: { slide: { id: 'show', layout: 'L', index: 1 } } })
    fake.stage('STREAM_FRAME', { jpeg: JPEG })
    vi.advanceTimersByTime(FRAME_QUIET_MS)
    expect(frames).toHaveLength(2)
  })

  it('close đóng socket', () => {
    const { fake, conn } = setup()
    conn.close()
    expect(fake.socket.close).toHaveBeenCalled()
  })
})

describe('decodeJpeg', () => {
  it('nhận base64, data URL, Buffer, Uint8Array; từ chối cái khác', () => {
    expect(decodeJpeg(JPEG.toString('base64'))).toEqual(JPEG)
    expect(decodeJpeg(`data:image/jpeg;base64,${JPEG.toString('base64')}`)).toEqual(JPEG)
    expect(decodeJpeg(JPEG)).toEqual(JPEG)
    expect(decodeJpeg(new Uint8Array(JPEG))).toEqual(JPEG)
    expect(decodeJpeg(Buffer.from([1, 2, 3, 4]))).toBeNull()
    expect(decodeJpeg(5)).toBeNull()
  })
})
