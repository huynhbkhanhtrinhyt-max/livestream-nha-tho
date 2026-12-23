import { describe, expect, it, vi } from 'vitest'
import { ServiceError } from '../lib/serviceError'
import { createObsPreview, PREVIEW_CACHE_MS, PREVIEW_WIDTH, SHOT_TIMEOUT_MS } from './obsPreview'

function setup(scene: string | null = 'Camera 1') {
  let clock = 1_000
  let shots = 0
  let current = scene
  const request = vi.fn(async (_type: string, _data?: Record<string, unknown>) => ({ imageData: `data:image/jpeg;base64,ảnh${++shots}` }))
  const preview = createObsPreview({ request, currentScene: () => current, now: () => clock })
  return {
    preview,
    request,
    tick: (ms: number) => {
      clock += ms
    },
    setScene: (next: string | null) => {
      current = next
    },
  }
}

describe('obsPreview', () => {
  it('chụp cảnh đang chọn trong OBS (JPEG rộng 960)', async () => {
    const { preview, request } = setup()
    expect(await preview.get()).toEqual({ scene: 'Camera 1', image: 'data:image/jpeg;base64,ảnh1' })
    expect(request).toHaveBeenCalledWith('GetSourceScreenshot', expect.objectContaining({ sourceName: 'Camera 1', imageFormat: 'jpg', imageWidth: PREVIEW_WIDTH }))
  })

  it('nhiều trang hỏi liền nhau thì dùng chung 1 ảnh; hết hạn hoặc đổi cảnh thì chụp lại', async () => {
    const { preview, request, tick, setScene } = setup()
    await preview.get()
    await preview.get()
    expect(request).toHaveBeenCalledTimes(1)
    tick(PREVIEW_CACHE_MS)
    await preview.get()
    expect(request).toHaveBeenCalledTimes(2)
    setScene('Camera 2')
    expect(await preview.get()).toMatchObject({ scene: 'Camera 2' })
    expect(request).toHaveBeenCalledTimes(3)
  })

  it('nhiều trang hỏi cùng lúc → OBS chỉ phải chụp 1 lần; chụp lỗi thì lần sau chụp lại', async () => {
    const { preview, request } = setup()
    const [a, b] = await Promise.all([preview.get(), preview.get()])
    expect(a).toEqual(b)
    expect(request).toHaveBeenCalledTimes(1)

    const broken = setup()
    broken.request.mockRejectedValueOnce(new Error('OBS bận'))
    await expect(broken.preview.get()).rejects.toThrow('OBS bận')
    await expect(broken.preview.get()).resolves.toMatchObject({ scene: 'Camera 1' })
  })

  it('OBS tắt đúng lúc đang chụp (không bao giờ trả lời) → báo lỗi sau vài giây, lần sau chụp lại được', async () => {
    vi.useFakeTimers()
    try {
      const { preview, request } = setup()
      request.mockReturnValueOnce(new Promise(() => {}))
      const stuck = expect(preview.get()).rejects.toBeInstanceOf(ServiceError)
      await vi.advanceTimersByTimeAsync(SHOT_TIMEOUT_MS)
      await stuck
      expect(await preview.get()).toMatchObject({ scene: 'Camera 1' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('OBS chưa sẵn sàng → báo lỗi dễ hiểu, không gọi OBS', async () => {
    const { preview, request } = setup(null)
    await expect(preview.get()).rejects.toBeInstanceOf(ServiceError)
    expect(request).not.toHaveBeenCalled()
  })
})
