import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FRAME_BURST_MS } from './freeshowBurst'
import { FRAME_QUIET_MS } from './freeshowFrames'
import { createFreeshowImages } from './freeshowImages'
import { SNAPSHOT_MAX_MISSES, SNAPSHOT_TIMEOUT_MS } from './freeshowSnapshot'

const png = (n: number) => Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, n])
const pngUrl = (n: number) => `data:image/png;base64,${png(n).toString('base64')}`
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])

function setup() {
  const sent: { channel: string; data: unknown }[] = []
  const frames: Buffer[] = []
  let clock = 0
  const images = createFreeshowImages({
    host: '10.0.0.5',
    send: (channel, data) => void sent.push({ channel, data }),
    onFrame: (f) => frames.push(f),
    now: () => clock,
  })
  return { images, sent, frames, tick: (ms: number) => void (clock += ms) }
}

/** FreeShow không trả lời lệnh chụp → chuyển sang nhận ảnh theo đợt. */
function toStreamMode(images: ReturnType<typeof setup>['images']) {
  images.slideChanged('default')
  images.setOn(true)
  vi.advanceTimersByTime(SNAPSHOT_TIMEOUT_MS * SNAPSHOT_MAX_MISSES)
  expect(images.getMode()).toBe('stream')
}

describe('freeshowImages', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('ảnh chụp PNG: chỉ nhận khi bật, báo ngay; ảnh y hệt không báo lại; slide mới thì báo lại (điệp khúc)', () => {
    const { images, frames } = setup()
    images.slideChanged('out1')
    images.handle('OUTPUT_FRAME', { frame: pngUrl(1) })
    expect(frames).toHaveLength(0)
    images.setOn(true)
    images.handle('OUTPUT_FRAME', { frame: pngUrl(1) })
    images.handle('OUTPUT_FRAME', { frame: pngUrl(1) })
    images.handle('OUTPUT_FRAME', { frame: `data:image/png;base64,${Buffer.from('khong phai anh').toString('base64')}` })
    expect(frames).toEqual([png(1)])
    images.slideChanged('out1')
    images.handle('OUTPUT_FRAME', { frame: pngUrl(1) })
    expect(frames).toHaveLength(2)
  })

  it('không phải tin ảnh thì trả false', () => {
    const { images } = setup()
    expect(images.handle('OUT', {})).toBe(false)
    expect(images.handle('OUTPUT_FRAME', null)).toBe(true)
  })

  it('FreeShow không trả lời lệnh chụp: quay về nhận ảnh theo đợt; nối lại thì thử chụp từng tấm lại', () => {
    const { images, sent } = setup()
    toStreamMode(images)
    expect(sent.filter((s) => s.channel === 'OUTPUT_FRAME')).toHaveLength(SNAPSHOT_MAX_MISSES)
    expect(sent.at(-1)).toEqual({ channel: 'STREAM_SUBSCRIBE', data: { outputId: 'default' } })
    vi.advanceTimersByTime(FRAME_BURST_MS)
    expect(sent.at(-1)).toEqual({ channel: 'STREAM_UNSUBSCRIBE', data: { outputId: 'default' } })
    images.reset()
    expect(images.getMode()).toBe('snapshot')
    images.slideChanged('default')
    expect(sent.at(-1)).toEqual({ channel: 'OUTPUT_FRAME', data: { outputId: 'default' } })
  })

  it('cách dự phòng: chỉ nhận JPEG đúng, lấy ảnh cuối khi FreeShow ngừng gửi (chuyển slide xong)', () => {
    const { images, frames, tick } = setup()
    toStreamMode(images)
    const frame = (n: number) => ({ id: 'default', jpeg: Buffer.from([0xff, 0xd8, n]), size: 3 })
    for (const n of [2, 3, 4]) {
      images.handle('STREAM_FRAME', frame(n))
      tick(80)
      vi.advanceTimersByTime(80)
    }
    images.handle('STREAM_FRAME', { jpeg: Buffer.from('khong phai anh').toString('base64') })
    expect(frames).toHaveLength(0)
    vi.advanceTimersByTime(FRAME_QUIET_MS)
    expect(frames).toEqual([Buffer.from([0xff, 0xd8, 4])])
  })

  it('cách dự phòng, ảnh gửi liên tục (nền video): vẫn báo ảnh mới nhất mỗi giây', () => {
    const { images, frames, tick } = setup()
    toStreamMode(images)
    for (let i = 0; i < 12; i++) {
      images.handle('STREAM_FRAME', { jpeg: JPEG })
      tick(100)
      vi.advanceTimersByTime(100)
    }
    expect(frames.length).toBeGreaterThanOrEqual(1)
    expect(frames.length).toBeLessThanOrEqual(2)
  })
})
