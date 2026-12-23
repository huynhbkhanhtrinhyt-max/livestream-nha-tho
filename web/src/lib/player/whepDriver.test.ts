import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlayerCallbacks } from './types'
import { WhepError, WhepNetworkError } from './whepClient'
import { whepDriver, whepLowDriver } from './whepDriver'

const mocks = vi.hoisted(() => ({
  startWhep: vi.fn(),
  createAudioMeter: vi.fn(),
  watchWhepStats: vi.fn(),
  watchPlayback: vi.fn(),
  playVideo: vi.fn(async () => {}),
}))

vi.mock('@/config', () => ({
  whepUrl: (_host?: string, variant = 'high') => `http://192.168.1.10:8889/${variant === 'low' ? 'live-low' : 'live'}/whep`,
}))
vi.mock('./whepClient', async (importOriginal) => ({ ...(await importOriginal<object>()), startWhep: mocks.startWhep }))
vi.mock('./audioMeter', async (importOriginal) => ({ ...(await importOriginal<object>()), createAudioMeter: mocks.createAudioMeter }))
vi.mock('./whepStats', () => ({ watchWhepStats: mocks.watchWhepStats }))
vi.mock('./playback', () => ({ watchPlayback: mocks.watchPlayback, playVideo: mocks.playVideo }))

const session = { pc: {}, stream: { getVideoTracks: () => [{}] }, stop: vi.fn() }
const stopWatch = vi.fn()
const stopStats = vi.fn()

function callbacks(wanted: { audio: boolean }): PlayerCallbacks {
  return { onPlaying: vi.fn(), onFail: vi.fn(), onStats: vi.fn(), wantsAudioLevel: () => wanted.audio }
}

/** Hàm đọc mức tiếng mà driver đưa cho bộ đo WebRTC. */
const audioReader = () => mocks.watchWhepStats.mock.calls[0][2] as (webrtcLevel: number | null) => number | null

beforeEach(() => {
  vi.clearAllMocks()
  mocks.startWhep.mockResolvedValue(session)
  mocks.watchPlayback.mockReturnValue(stopWatch)
  mocks.watchWhepStats.mockReturnValue(stopStats)
})

describe('whepDriver', () => {
  it('mất mạng → "network", 404 → "offline", mã lỗi khác → "error"', async () => {
    const cases = [
      [new WhepNetworkError(), 'network'],
      [new WhepError(404), 'offline'],
      [new WhepError(500), 'error'],
    ] as const
    for (const [error, reason] of cases) {
      mocks.startWhep.mockRejectedValueOnce(error)
      const cb = callbacks({ audio: false })
      await whepDriver.start({} as HTMLVideoElement, cb)
      expect(cb.onFail).toHaveBeenCalledWith(reason)
    }
  })

  it('máy chủ chỉ gửi được tiếng (TV LG không giải mã H264 qua WebRTC): báo "no-picture" ngay, đóng phiên', async () => {
    mocks.startWhep.mockResolvedValueOnce({ ...session, stream: { getVideoTracks: () => [] } })
    const cb = callbacks({ audio: false })
    await whepDriver.start({} as HTMLVideoElement, cb)
    expect(cb.onFail).toHaveBeenCalledWith('no-picture')
    expect(session.stop).toHaveBeenCalledOnce()
    expect(mocks.watchPlayback).not.toHaveBeenCalled()
  })

  it('TV (không cần mức tiếng) không tạo AudioContext; điện thoại dọc thì tạo khi bắt đầu đo', async () => {
    const wanted = { audio: false }
    const meter = { level: () => 0.4, close: vi.fn() }
    mocks.createAudioMeter.mockReturnValue(meter)
    const stop = await whepDriver.start({} as HTMLVideoElement, callbacks(wanted))
    expect(audioReader()(0)).toBe(0)
    expect(mocks.createAudioMeter).not.toHaveBeenCalled()
    wanted.audio = true
    expect(audioReader()(0)).toBe(0.4)
    expect(mocks.createAudioMeter).toHaveBeenCalledOnce()
    stop()
    expect(meter.close).toHaveBeenCalledOnce()
    expect(session.stop).toHaveBeenCalledOnce()
    expect(stopWatch).toHaveBeenCalledOnce()
    expect(stopStats).toHaveBeenCalledOnce()
  })

  it('tạo bộ đo tiếng lỗi (TV cũ) thì vẫn phát, dùng số đo của WebRTC', async () => {
    mocks.createAudioMeter.mockImplementation(() => {
      throw new Error('AudioContext lỗi')
    })
    const cb = callbacks({ audio: true })
    await whepDriver.start({} as HTMLVideoElement, cb)
    expect(audioReader()(0.2)).toBe(0.2)
    expect(cb.onFail).not.toHaveBeenCalled()
    expect(mocks.playVideo).toHaveBeenCalledOnce()
  })

  it('lỗi giữa lúc khởi động sau khi đã mở phiên → đóng phiên, không sót kết nối', async () => {
    const video = {} as HTMLVideoElement
    Object.defineProperty(video, 'srcObject', {
      set(value: unknown) {
        if (value) throw new TypeError('srcObject không hỗ trợ')
      },
    })
    await expect(whepDriver.start(video, callbacks({ audio: false }))).rejects.toThrow('srcObject')
    expect(session.stop).toHaveBeenCalledOnce()
    expect(mocks.playVideo).not.toHaveBeenCalled()
  })

  it('bản đầy đủ xem path live, bản nhẹ xem path live-low', async () => {
    await whepDriver.start({} as HTMLVideoElement, callbacks({ audio: false }))
    await whepLowDriver.start({} as HTMLVideoElement, callbacks({ audio: false }))
    expect(mocks.startWhep.mock.calls.map((call) => call[0])).toEqual([
      'http://192.168.1.10:8889/live/whep',
      'http://192.168.1.10:8889/live-low/whep',
    ])
  })
})
