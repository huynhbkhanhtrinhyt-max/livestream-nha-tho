import { describe, expect, it } from 'vitest'
import { createWeakMeter, DIRECT_DROPS_MAX, firstRemoteRoute, nextRemoteRoute, WEAK_WINDOW_MS } from './remoteRoute'

describe('đường cho người xem từ xa', () => {
  it('nối thẳng trước; máy không có WebRTC thì dùng đường dự phòng luôn', () => {
    expect(firstRemoteRoute(true)).toBe('direct')
    expect(firstRemoteRoute(false)).toBe('relay')
  })

  it('không nối thẳng được thì chuyển ngay, không thử đi thử lại', () => {
    expect(nextRemoteRoute('direct', 'error', false, 0)).toBe('relay')
  })

  it('đang xem mà rớt thì nối thẳng lại, rớt nhiều lần mới chuyển', () => {
    expect(nextRemoteRoute('direct', 'error', true, 1)).toBe('direct')
    expect(nextRemoteRoute('direct', 'frozen', true, DIRECT_DROPS_MAX)).toBe('relay')
  })

  it('nhà thờ chưa phát, máy người xem mất mạng: giữ đường đang dùng', () => {
    expect(nextRemoteRoute('direct', 'offline', false, 0)).toBe('direct')
    expect(nextRemoteRoute('direct', 'network', true, DIRECT_DROPS_MAX)).toBe('direct')
    expect(nextRemoteRoute('relay', 'error', true, 0)).toBe('relay')
  })
})

describe('đếm lúc giật', () => {
  const run = (weakWhen: (second: number) => boolean, seconds: number) => {
    const meter = createWeakMeter()
    return Array.from({ length: seconds }, (_, s) => meter.add({ video: weakWhen(s) ? 'poor' : 'good', network: null }, s * 1000)).indexOf(true)
  }
  it('giật vài giây rồi hết thì thôi, giật quá nửa thời gian mới đổi', () => {
    expect(run((s) => s < 6, 60)).toBe(-1)
    expect(run((s) => s % 4 === 0, 60)).toBe(-1)
    expect(run(() => true, 60)).toBe(WEAK_WINDOW_MS / 1000)
  })
  it('mất gói nhiều cũng tính là giật', () => {
    const meter = createWeakMeter()
    let changed = false
    for (let s = 0; s <= 20; s++) changed = meter.add({ video: 'good', network: 'poor' }, s * 1000)
    expect(changed).toBe(true)
  })
})
