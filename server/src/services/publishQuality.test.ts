import { describe, expect, it } from 'vitest'
import { createPublishQuality, GOOD_SAMPLES_TO_CLEAR, isBadSample } from './publishQuality'

const session = (packets: number, lost: number, path = 'cam1', id = 's1', state = 'publish') => ({
  id,
  state,
  path,
  inboundRTPPackets: packets,
  inboundRTPPacketsLost: lost,
})

describe('isBadSample', () => {
  it('mất trên 2% gói là xấu, dưới là tốt', () => {
    expect(isBadSample({ packets: 0, lost: 0 }, { packets: 1000, lost: 10 })).toBe(false)
    expect(isBadSample({ packets: 0, lost: 0 }, { packets: 1000, lost: 50 })).toBe(true)
  })
  it('gói không về thêm (hình đứng) là xấu', () => {
    expect(isBadSample({ packets: 500, lost: 0 }, { packets: 500, lost: 0 })).toBe(true)
  })
})

describe('createPublishQuality', () => {
  it('lần hỏi đầu chưa đủ dữ liệu so sánh nên chưa báo yếu', () => {
    expect(createPublishQuality().update([session(100, 50)])).toEqual([])
  })

  it('báo yếu khi mất gói, hết yếu sau vài lần tốt liên tiếp', () => {
    const q = createPublishQuality()
    q.update([session(0, 0)])
    expect(q.update([session(1000, 100)])).toEqual(['cam1'])
    let packets = 1000
    for (let i = 1; i < GOOD_SAMPLES_TO_CLEAR; i++) {
      packets += 1000
      expect(q.update([session(packets, 100)])).toEqual(['cam1'])
    }
    expect(q.update([session(packets + 1000, 100)])).toEqual([])
  })

  it('bỏ qua phiên đọc (TV xem) và phiên đã đóng thì hết yếu', () => {
    const q = createPublishQuality()
    q.update([session(0, 0), session(0, 0, 'live', 'r1', 'read')])
    expect(q.update([session(10, 50), session(0, 0, 'live', 'r1', 'read')])).toEqual(['cam1'])
    expect(q.update([])).toEqual([])
  })

  it('dữ liệu lạ thì bỏ qua', () => {
    expect(createPublishQuality().update([{ x: 1 }, null])).toEqual([])
  })
})
