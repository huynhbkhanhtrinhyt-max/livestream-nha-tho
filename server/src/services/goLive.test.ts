import { describe, expect, it, vi } from 'vitest'
import type { TvPresence } from '../../../shared/protocol'
import { createGoLive } from './goLive'

const tv = (connId: string, patch: Partial<TvPresence>): TvPresence => ({
  connId,
  tvId: connId,
  tvName: connId,
  device: { kind: 'desktop', label: 'Laptop', webrtc: true, hlsNative: false, mse: true, ua: '', screen: '' },
  playback: 'webrtc',
  state: 'playing',
  quality: 'good',
  connectedAt: 0,
  ...patch,
})

describe('goLive', () => {
  it('tất cả: chỉ gửi cho máy trễ từ 1 giây hoặc chưa đo được; máy sát hiện tại và máy chưa xem thì để yên', () => {
    const send = vi.fn(() => true)
    const list = () => [tv('nhanh', { delayMs: 320 }), tv('lg', { delayMs: 4_850 }), tv('la', { delayMs: null }), tv('cho', { state: 'connecting' })]
    expect(createGoLive({ list, send }).all()).toEqual({ sent: 2, kept: 1 })
    expect(send.mock.calls).toEqual([['lg'], ['la']])
  })

  it('1 máy: luôn gửi; máy vừa rời hoặc không ai xem thì báo', () => {
    const goLive = createGoLive({ list: () => [], send: (id) => id === 'nhanh' })
    expect(goLive.one('nhanh')).toEqual({ sent: 1, kept: 0 })
    expect(() => goLive.one('da-roi')).toThrow(/vừa rời/)
    expect(() => goLive.all()).toThrow(/Chưa có thiết bị/)
  })
})
