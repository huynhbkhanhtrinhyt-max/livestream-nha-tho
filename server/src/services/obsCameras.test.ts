import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createObsCameras, heavyDetail } from './obsCameras'

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

/** OBS giả với 1 camera USB; tên trường như OBS 33 trả (đọc thật 23/12). */
function setup(settings: Record<string, unknown>, { picture = true, sizes = ['3840x2160', '1920x1080', '1280x720'] } = {}) {
  let current = settings
  const request = vi.fn(async (type: string, data?: Record<string, unknown>) => {
    if (type === 'GetInputList')
      return { inputs: [{ inputName: 'Camera USB', inputKind: 'dshow_input' }, { inputName: 'Mic/Aux', inputKind: 'wasapi_input_capture' }] }
    if (type === 'GetInputSettings') return { inputKind: 'dshow_input', inputSettings: current }
    if (type === 'GetInputPropertiesListPropertyItems') return { propertyItems: sizes.map((value) => ({ itemEnabled: true, itemName: value, itemValue: value })) }
    if (type === 'SetInputSettings') {
      const next = data?.inputSettings as Record<string, unknown>
      current = data?.overlay ? { ...current, ...next } : next
      return {}
    }
    if (type === 'GetSourceScreenshot' && picture) return { imageData: '' }
    throw new Error(`Failed to render screenshot (${type})`)
  })
  return { cameras: createObsCameras({ request, checkMs: 0 }), request, settings: () => current }
}

describe('heavyDetail', () => {
  it('trên 30 hình/giây hoặc trên 1080p là nặng', () => {
    expect(heavyDetail({ res_type: 1, resolution: '1920x1080', frame_interval: 166_666 })).toBe('1920x1080, 60 hình/giây')
    expect(heavyDetail({ res_type: 1, resolution: '3840x2160', frame_interval: 333_333 })).toBe('3840x2160, 30 hình/giây')
    expect(heavyDetail({ res_type: 1, resolution: '1920x1080', frame_interval: 0 })).toBe('1920x1080, tốc độ cao nhất')
  })

  it('để mặc định, theo nhịp OBS, 1080p 30: không nặng', () => {
    expect(heavyDetail({})).toBeNull()
    expect(heavyDetail({ res_type: 0, frame_interval: 166_666 })).toBeNull()
    expect(heavyDetail({ res_type: 1, resolution: '1920x1080', frame_interval: -1 })).toBeNull()
    expect(heavyDetail({ res_type: 1, resolution: '1920x1080', frame_interval: 333_333 })).toBeNull()
  })
})

describe('obsCameras.lighten', () => {
  it('60 hình/giây → 30, giữ nguyên cỡ hình và các cài đặt khác', async () => {
    const { cameras, settings } = setup({ video_device_id: 'usb', res_type: 1, resolution: '1280x720', frame_interval: 166_666 })
    expect(await cameras.heavy()).toEqual([{ name: 'Camera USB', detail: '1280x720, 60 hình/giây' }])
    expect(await cameras.lighten()).toEqual(['Camera USB'])
    expect(settings()).toEqual({ video_device_id: 'usb', res_type: 1, resolution: '1280x720', frame_interval: 333_333 })
    expect(await cameras.heavy()).toEqual([])
  })

  it('4K → cỡ lớn nhất camera có mà không quá 1080p', async () => {
    const { cameras, settings } = setup({ res_type: 1, resolution: '3840x2160', frame_interval: -1 })
    await cameras.lighten()
    expect(settings()).toMatchObject({ resolution: '1920x1080', frame_interval: 333_333 })
  })

  it('camera mất hình sau khi giảm: trả lại y như cũ và báo', async () => {
    const before = { video_device_id: 'usb', res_type: 1, resolution: '1920x1080', frame_interval: 166_666 }
    const { cameras, settings } = setup(before, { picture: false })
    await expect(cameras.lighten()).rejects.toThrow(/đã trả lại như cũ/)
    expect(settings()).toEqual(before)
  })

  it('không có camera nặng: báo cho biết, không đụng gì vào OBS', async () => {
    const { cameras, request } = setup({ res_type: 0 })
    await expect(cameras.lighten()).rejects.toThrow(/đã ở mức nhẹ/)
    expect(request.mock.calls.some(([type]) => type === 'SetInputSettings')).toBe(false)
  })
})
