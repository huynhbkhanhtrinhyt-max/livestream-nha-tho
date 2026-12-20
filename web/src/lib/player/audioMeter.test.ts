import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAudioMeter, createLazyAudioMeter, type AudioMeter } from './audioMeter'

const fakeMeter = (value: number) => ({ level: () => value, close: vi.fn<() => void>() })
const streamWithAudio = () => ({ getAudioTracks: () => [{}] }) as unknown as MediaStream

afterEach(() => vi.unstubAllGlobals())

describe('createLazyAudioMeter', () => {
  it('không cần đo (TV) thì không tạo AudioContext, trả số đo của WebRTC', () => {
    const create = vi.fn(() => fakeMeter(0.3))
    const meter = createLazyAudioMeter(create, () => false)
    expect(meter.level(0.1)).toBe(0.1)
    expect(meter.level(null)).toBeNull()
    expect(create).not.toHaveBeenCalled()
  })

  it('tạo khi bắt đầu cần đo (điện thoại xoay dọc), chỉ tạo 1 lần, đóng khi dừng', () => {
    let wanted = false
    const inner = fakeMeter(0.3)
    const create = vi.fn(() => inner)
    const meter = createLazyAudioMeter(create, () => wanted)
    expect(meter.level(null)).toBeNull()
    wanted = true
    expect(meter.level(null)).toBe(0.3)
    expect(meter.level(null)).toBe(0.3)
    expect(create).toHaveBeenCalledOnce()
    meter.close()
    expect(inner.close).toHaveBeenCalledOnce()
    expect(meter.level(0.2)).toBe(0.2)
    expect(create).toHaveBeenCalledOnce()
  })

  it('tạo lỗi (TV/trình duyệt cũ) thì bỏ đo, không thử lại, vẫn chạy tiếp', () => {
    const create = vi.fn((): AudioMeter | null => {
      throw new Error('AudioContext không được hỗ trợ')
    })
    const meter = createLazyAudioMeter(create, () => true)
    expect(meter.level(0.05)).toBe(0.05)
    expect(meter.level(0.05)).toBe(0.05)
    expect(create).toHaveBeenCalledOnce()
    expect(() => meter.close()).not.toThrow()
  })
})

describe('createAudioMeter', () => {
  it('trình duyệt không có AudioContext thì trả null', () => {
    vi.stubGlobal('AudioContext', undefined)
    expect(createAudioMeter(streamWithAudio())).toBeNull()
  })

  it('new AudioContext() ném lỗi thì trả null, không ném ra ngoài', () => {
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor() {
          throw new Error('quá nhiều AudioContext')
        }
      },
    )
    expect(createAudioMeter(streamWithAudio())).toBeNull()
  })

  it('nối nguồn tiếng lỗi thì đóng AudioContext vừa tạo và trả null', () => {
    const close = vi.fn(async () => {})
    vi.stubGlobal(
      'AudioContext',
      class {
        close = close
        createMediaStreamSource() {
          throw new Error('luồng không có tiếng')
        }
      },
    )
    expect(createAudioMeter(streamWithAudio())).toBeNull()
    expect(close).toHaveBeenCalledOnce()
  })
})
