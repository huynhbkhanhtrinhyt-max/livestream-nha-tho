import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FIRST_FRAME_MAX_MS, STALL_MS, watchPlayback } from './playback'
import { networkLevel, videoLevel } from './whepStats'

/** Thẻ video giả: test tự tăng currentTime như đang phát. */
const fakeVideo = () => ({ currentTime: 0, paused: false }) as unknown as HTMLVideoElement & { currentTime: number; paused: boolean }

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('watchPlayback', () => {
  it('hình chạy → onPlaying 1 lần; đứng yên quá 6 giây → onStall', () => {
    const video = fakeVideo()
    const onPlaying = vi.fn()
    const onStall = vi.fn()
    const stop = watchPlayback(video, { onPlaying, onStall })
    video.currentTime = 0.5
    vi.advanceTimersByTime(500)
    video.currentTime = 1
    vi.advanceTimersByTime(500)
    expect(onPlaying).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(STALL_MS)
    expect(onStall).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(onStall).toHaveBeenCalledOnce()
    stop()
  })

  it('đang chờ người bấm phát (video tạm dừng) thì không báo lỗi', () => {
    const video = fakeVideo()
    video.paused = true
    const onStall = vi.fn()
    watchPlayback(video, { onPlaying: vi.fn(), onStall })
    vi.advanceTimersByTime(FIRST_FRAME_MAX_MS * 2)
    expect(onStall).not.toHaveBeenCalled()
  })

  it('nối được mà 15 giây chưa ra hình thì báo lỗi để thử lại', () => {
    const onStall = vi.fn()
    watchPlayback(fakeVideo(), { onPlaying: vi.fn(), onStall })
    vi.advanceTimersByTime(FIRST_FRAME_MAX_MS + 500)
    expect(onStall).toHaveBeenCalledOnce()
  })
})

describe('mức hình / mạng cho "Kiểm tra nhanh"', () => {
  it('khung hình mỗi giây', () => {
    expect(videoLevel(30)).toBe('good')
    expect(videoLevel(18)).toBe('fair')
    expect(videoLevel(5)).toBe('poor')
  })

  it('tỉ lệ mất gói', () => {
    expect(networkLevel(0)).toBe('good')
    expect(networkLevel(0.02)).toBe('fair')
    expect(networkLevel(0.2)).toBe('poor')
  })
})
