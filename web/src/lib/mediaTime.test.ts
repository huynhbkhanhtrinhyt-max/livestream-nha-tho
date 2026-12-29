import { describe, expect, it } from 'vitest'
import type { MediaPlay } from '@shared/protocol'
import { follow, positionOf } from './mediaTime'

const play = (atMs: number, patch: Partial<MediaPlay> = {}): MediaPlay => ({ state: 'playing', leftMs: 30_000 - atMs, totalMs: 30_000, ...patch })

describe('đồng hồ của thanh thời gian', () => {
  it('giữa 2 lần máy chính báo vẫn chạy đều', () => {
    const clock = follow(null, play(3_000), false, 100)
    expect(positionOf(clock, 100)).toBe(3_000)
    expect(positionOf(clock, 1_600)).toBe(4_500)
  })

  it('số mới lệch ít: không nhảy, chỉnh dần', () => {
    const clock = follow(null, play(3_000), false, 0)
    const next = follow(clock, play(4_800), false, 2_000) // đồng hồ mình đang ở 5.000
    expect(positionOf(next, 2_000)).toBeCloseTo(4_950)
  })

  it('lệch hẳn (vừa tua): nhảy tới luôn', () => {
    const next = follow(follow(null, play(3_000), false, 0), play(20_000), false, 2_000)
    expect(positionOf(next, 2_000)).toBe(20_000)
  })

  it('video lặp: qua khúc nối không chạy ngược', () => {
    const clock = follow(null, play(29_000), true, 0)
    expect(positionOf(clock, 1_500)).toBe(500)
    const next = follow(clock, play(29_900), true, 1_000) // mình đã về 0, máy chính còn báo 29,9 giây
    expect(positionOf(next, 1_000)).toBeGreaterThan(29_900)
    expect(positionOf(next, 1_100)).toBeLessThan(200)
  })

  it('không lặp thì dừng ở cuối; tạm dừng thì đứng yên đúng chỗ', () => {
    expect(positionOf(follow(null, play(29_500), false, 0), 5_000)).toBe(30_000)
    const paused = follow(follow(null, play(3_000), false, 0), play(5_200, { state: 'paused' }), false, 2_000)
    expect(positionOf(paused, 9_000)).toBe(5_200)
  })
})
