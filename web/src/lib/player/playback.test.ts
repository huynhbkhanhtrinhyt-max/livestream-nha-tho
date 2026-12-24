import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FIRST_FRAME_MAX_MS, FROZEN_MS, NO_PICTURE_MS, STALL_MS, watchPlayback } from './playback'
import { networkLevel, videoLevel } from './whepStats'

/** Thẻ video giả: test tự tăng currentTime như đang phát. */
const fakeVideo = (videoWidth = 1920) =>
  ({ currentTime: 0, paused: false, videoWidth }) as unknown as HTMLVideoElement & { currentTime: number; paused: boolean; videoWidth: number }
const callbacks = () => ({ onPlaying: vi.fn(), onStall: vi.fn(), onNoPicture: vi.fn(), onFrozen: vi.fn() })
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
    const cb = callbacks()
    const { onPlaying, onStall } = cb
    const stop = watchPlayback(video, cb)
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
    const cb = callbacks()
    const { onPlaying, onNoPicture } = cb
    watchPlayback(video, cb)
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
    const cb = callbacks()
    const { onPlaying, onNoPicture } = cb
    watchPlayback(video, cb)
    play(video, 3000)
    video.videoWidth = 1920
    play(video, 10_000)
    expect(onPlaying).toHaveBeenCalledOnce()
    expect(onNoPicture).not.toHaveBeenCalled()
  })

  /** Video có bộ đếm khung hình: `rate` khung mỗi nửa giây. */
  function countedVideo() {
    const video = fakeVideo()
    const count = { frames: 0 }
    video.getVideoPlaybackQuality = () => ({ totalVideoFrames: count.frames }) as VideoPlaybackQuality
    const run = (ms: number, rate: number) => {
      for (let t = 0; t < ms; t += 500) {
        count.frames += rate
        play(video, 500)
      }
    }
    return { video, run }
  }

  it('đang xem mà hình đứng, tiếng vẫn chạy (TV TCL 24/12): báo 1 lần sau 8 giây', () => {
    const { video, run } = countedVideo()
    const cb = callbacks()
    watchPlayback(video, cb)
    run(10_000, 15)
    run(FROZEN_MS - 500, 0)
    expect(cb.onFrozen).not.toHaveBeenCalled()
    run(1000, 0)
    expect(cb.onFrozen).toHaveBeenCalledOnce()
    run(20_000, 0)
    expect(cb.onFrozen).toHaveBeenCalledOnce()
    expect(cb.onStall).not.toHaveBeenCalled()
  })

  it('TV đời cũ (Chrome dưới 80) chỉ có bộ đếm tên cũ webkitDecodedFrameCount: vẫn nhận ra hình đứng', () => {
    const video = fakeVideo() as HTMLVideoElement & { webkitDecodedFrameCount: number }
    video.webkitDecodedFrameCount = 0
    const cb = callbacks()
    watchPlayback(video, cb)
    for (let t = 0; t < 10_000; t += 500) {
      video.webkitDecodedFrameCount += 15
      play(video, 500)
    }
    expect(cb.onFrozen).not.toHaveBeenCalled()
    play(video, FROZEN_MS + 500)
    expect(cb.onFrozen).toHaveBeenCalledOnce()
  })

  it('hình chậm nhưng còn chạy, hoặc trình duyệt không đếm được khung hình: không báo đứng', () => {
    const slow = countedVideo()
    const cb = callbacks()
    watchPlayback(slow.video, cb)
    run30(slow.run)
    const noCounter = countedVideo()
    watchPlayback(noCounter.video, cb)
    noCounter.run(60_000, 0)
    const old = fakeVideo()
    watchPlayback(old, cb)
    play(old, 60_000)
    expect(cb.onFrozen).not.toHaveBeenCalled()
  })
  /** 30 giây, cứ 3 giây mới thêm 1 khung hình. */
  function run30(run: (ms: number, rate: number) => void) {
    for (let i = 0; i < 10; i += 1) {
      run(500, 1)
      run(2500, 0)
    }
  }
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
