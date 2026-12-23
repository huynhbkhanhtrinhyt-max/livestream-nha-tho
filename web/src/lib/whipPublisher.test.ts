import { describe, expect, it } from 'vitest'
import { preferH264, rateNetwork, readSentSize } from './whipPublisher'

describe('readSentSize', () => {
  const pc = (reports: object[]) => ({ getStats: async () => new Map(reports.map((r, i) => [String(i), r])) as unknown as RTCStatsReport })

  it('lấy cỡ hình đang gửi, bỏ qua tiếng; chưa gửi khung nào thì null', async () => {
    expect(await readSentSize(pc([{ type: 'outbound-rtp', kind: 'audio' }, { type: 'outbound-rtp', kind: 'video', frameWidth: 1920, frameHeight: 1080 }]))).toEqual({ width: 1920, height: 1080 })
    expect(await readSentSize(pc([{ type: 'outbound-rtp', kind: 'video' }]))).toBeNull()
  })
})

describe('preferH264', () => {
  it('đưa H264 lên đầu, giữ thứ tự còn lại', () => {
    const codecs = [{ mimeType: 'video/VP8' }, { mimeType: 'video/H264', id: 1 }, { mimeType: 'video/rtx' }, { mimeType: 'video/h264', id: 2 }]
    expect(preferH264(codecs).map((c) => c.mimeType)).toEqual(['video/H264', 'video/h264', 'video/VP8', 'video/rtx'])
  })
  it('không có H264 thì giữ nguyên', () => {
    expect(preferH264([{ mimeType: 'video/VP8' }])).toEqual([{ mimeType: 'video/VP8' }])
  })
})

describe('rateNetwork', () => {
  it('phân loại theo thời gian đi-về', () => {
    expect(rateNetwork(null)).toBe('good')
    expect(rateNetwork(40)).toBe('good')
    expect(rateNetwork(200)).toBe('slow')
    expect(rateNetwork(900)).toBe('bad')
  })
})
