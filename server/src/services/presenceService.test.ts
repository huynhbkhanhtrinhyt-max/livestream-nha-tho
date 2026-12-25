import { describe, expect, it } from 'vitest'
import { VIEWER_LOST_KEEP_MS, type DeviceInfo } from '../../../shared/protocol'
import { createPresenceService } from './presenceService'

const tv: DeviceInfo = {
  kind: 'samsung-tizen',
  label: 'Samsung TV',
  webrtc: true,
  hlsNative: false,
  mse: true,
  ua: 'Tizen',
  screen: '1920x1080',
}

describe('presenceService', () => {
  it('2 máy trùng tên vẫn là 2 thiết bị (theo kết nối, không theo tvId)', () => {
    const presence = createPresenceService(() => 1000)
    presence.join('conn-a', { tvId: 'tang-2', tvName: 'Tầng 2', device: tv })
    presence.join('conn-b', { tvId: 'tang-2', tvName: 'Tầng 2', device: tv })
    expect(presence.list()).toHaveLength(2)
    presence.leave('conn-a')
    expect(presence.list()).toHaveLength(1)
  })

  it('mới vào là idle; update báo có thay đổi hay không', () => {
    const presence = createPresenceService(() => 5)
    expect(presence.join('c', { tvId: 'tv', tvName: 'TV', device: tv })).toMatchObject({ playback: 'none', state: 'idle', connectedAt: 5 })
    expect(presence.update('c', 'webrtc', 'playing')).toBe(true)
    expect(presence.update('c', 'webrtc', 'playing')).toBe(false)
    expect(presence.update('khong-co', 'hls', 'playing')).toBe(false)
    expect(presence.list()[0]).toMatchObject({ playback: 'webrtc', state: 'playing' })
  })

  it('chào lại trên cùng kết nối thì đổi tên, giữ trạng thái và giờ vào', () => {
    let clock = 10
    const presence = createPresenceService(() => clock)
    presence.join('c', { tvId: 'tv-cu', tvName: 'TV cũ', device: tv })
    presence.update('c', 'hls', 'playing')
    clock = 99
    expect(presence.join('c', { tvId: 'tv-moi', tvName: 'TV mới', device: tv })).toMatchObject({
      tvName: 'TV mới',
      state: 'playing',
      connectedAt: 10,
    })
  })

  it('sắp theo tên kiểu tiếng Việt, số theo thứ tự tự nhiên', () => {
    const presence = createPresenceService()
    for (const [id, name] of [['a', 'Tầng 10'], ['b', 'Ngoài trời'], ['c', 'Tầng 2'], ['d', 'Đại sảnh']]) {
      presence.join(id, { tvId: 'x', tvName: name, device: tv })
    }
    expect(presence.list().map((p) => p.tvName)).toEqual(['Đại sảnh', 'Ngoài trời', 'Tầng 2', 'Tầng 10'])
  })

  it('rời khi chưa chào thì không có gì', () => {
    expect(createPresenceService().leave('chua-chao')).toBeUndefined()
  })

  it('quality chỉ giữ khi đang phát; đổi quality cũng tính là thay đổi', () => {
    const presence = createPresenceService(() => 5)
    presence.join('c', { tvId: 'tv', tvName: 'TV', device: tv })
    expect(presence.update('c', 'webrtc', 'playing', 'good')).toBe(true)
    expect(presence.update('c', 'webrtc', 'playing', 'weak')).toBe(true)
    expect(presence.list()[0].quality).toBe('weak')
    presence.update('c', 'webrtc', 'connecting', 'weak')
    expect(presence.list()[0].quality).toBeNull()
  })

  it('bản đang xem (đầy đủ / nhẹ 480p): đổi bản cũng tính là thay đổi, máy bản cũ không gửi = bản đầy đủ', () => {
    const presence = createPresenceService(() => 5)
    presence.join('c', { tvId: 'dt', tvName: 'Điện thoại', device: tv })
    expect(presence.list()[0].variant).toBeUndefined()
    expect(presence.update('c', 'webrtc', 'playing', 'good')).toBe(true)
    expect(presence.update('c', 'webrtc', 'playing', 'good', 'high')).toBe(false)
    expect(presence.update('c', 'webrtc', 'playing', 'good', 'low')).toBe(true)
    expect(presence.list()[0].variant).toBe('low')
    expect(presence.update('c', 'webrtc', 'playing', 'good', 'low')).toBe(false)
  })

  it('máy đang xem rớt kết nối: vào danh sách mất kết nối 1 phút, vào lại thì bỏ', () => {
    let clock = 1000
    const presence = createPresenceService(() => clock)
    presence.join('a', { tvId: 'tang-3', tvName: 'Tầng 3', device: tv })
    presence.update('a', 'webrtc', 'playing')
    presence.join('b', { tvId: 'tang-4', tvName: 'Tầng 4', device: tv })
    presence.leave('a')
    presence.leave('b') // chưa từng phát được: không báo
    expect(presence.lost()).toEqual([{ tvId: 'tang-3', tvName: 'Tầng 3', lostAt: 1000 }])
    presence.join('a2', { tvId: 'tang-3', tvName: 'Tầng 3', device: tv })
    expect(presence.lost()).toEqual([])
    presence.update('a2', 'webrtc', 'playing')
    presence.leave('a2')
    clock += VIEWER_LOST_KEEP_MS
    expect(presence.lost()).toEqual([])
  })

  it('độ trễ của máy xem: luôn ghi lại nhưng không đẩy dashboard riêng, thôi xem thì bỏ (25/12)', () => {
    const presence = createPresenceService(() => 10)
    presence.join('c', { tvId: 'tv', tvName: 'TV', device: tv })
    expect(presence.update('c', 'hls', 'playing', 'good', 'high', 5)).toBe(true)
    expect(presence.update('c', 'hls', 'playing', 'good', 'high', 5)).toBe(false)
    expect(presence.update('c', 'hls', 'playing', 'good', 'high', 12)).toBe(false)
    expect(presence.list()[0]).toMatchObject({ connId: 'c', delayMs: 12 })
    presence.update('c', 'hls', 'connecting', null, 'high', 12)
    expect(presence.list()[0].delayMs).toBeNull()
  })
})
