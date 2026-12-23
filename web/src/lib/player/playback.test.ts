import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FIRST_FRAME_MAX_MS, NO_PICTURE_MS, STALL_MS, watchPlayback } from './playback'
import { networkLevel, videoLevel } from './whepStats'

/** Thẻ video giả: test tự tăng currentTime như đang phát. */
const fakeVideo = (videoWidth = 1920) =>
  ({ currentTime: 0, paused: false, videoWidth }) as unknown as HTMLVideoElement & { currentTime: number; paused: boolean; videoWidth: number }
const callbacks = () => ({ onPlaying: vi.fn(), onStall: vi.fn(), onNoPicture: vi.fn() })
/** Phát `ms`, currentTime chạy đều như thật. */
function play(video: { currentTime: number }, ms: number) {
  for (let t = 0; t < ms; t += 500) {
    video.currentTime += 0.5
    vi.advanceTimersByTime(500)
  }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('watchPlayback', () => {
  it('hình chạy → onPlaying 1 lần; đứng yên quá 6 giây → onStall', () => {
    const video = fakeVideo()
    const { onPlaying, onStall, onNoPicture } = callbacks()
    const stop = watchPlayback(video, { onPlaying, onStall, onNoPicture })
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
    const { onStall, ...rest } = callbacks()
    watchPlayback(video, { ...rest, onStall })
    vi.advanceTimersByTime(FIRST_FRAME_MAX_MS * 2)
    expect(onStall).not.toHaveBeenCalled()
  })

  it('nối được mà 15 giây chưa ra hình thì báo lỗi để thử lại', () => {
    const { onStall, ...rest } = callbacks()
    watchPlayback(fakeVideo(), { ...rest, onStall })
    vi.advanceTimersByTime(FIRST_FRAME_MAX_MS + 500)
    expect(onStall).toHaveBeenCalledOnce()
  })

  it('có tiếng mà không có hình (TV LG 22/12): không coi là đang phát, vài giây sau báo để đổi cách phát', () => {
    const video = fakeVideo(0)
    const { onPlaying, onStall, onNoPicture } = callbacks()
    watchPlayback(video, { onPlaying, onStall, onNoPicture })
    play(video, NO_PICTURE_MS)
    expect(onNoPicture).not.toHaveBeenCalled()
    play(video, 1000)
    expect(onNoPicture).toHaveBeenCalledOnce()
    play(video, 20_000)
    expect(onNoPicture).toHaveBeenCalledOnce()
    expect(onPlaying).not.toHaveBeenCalled()
  })

  it('tiếng tới trước hình 2–3 giây (chờ keyframe) là bình thường', () => {
    const video = fakeVideo(0)
    const { onPlaying, onStall, onNoPicture } = callbacks()
    watchPlayback(video, { onPlaying, onStall, onNoPicture })
    play(video, 3000)
    video.videoWidth = 1920
    play(video, 10_000)
    expect(onPlaying).toHaveBeenCalledOnce()
    expect(onNoPicture).not.toHaveBeenCalled()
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
