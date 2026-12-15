import { describe, expect, it } from 'vitest'
import type { DeviceInfo } from '../../../shared/protocol'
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
})
