import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_CAMERA_WINDOW_PLACE, type ObsSources } from '../../../shared/protocol'
import { createCameraWindow, FORGET_MS, HIDE_MS } from './cameraWindow'
import type { SlideCover } from './projectors/slideCover'

const source = (visible: boolean): ObsSources => ({ scene: 'Cảnh 1', items: [{ id: 1, name: 'Camera', kind: 'camera', visible, rotation: 0, zoom: 100 }] })

function setup() {
  const at = { cover: 'full' as SlideCover, sources: source(true), ready: true }
  const layer = { show: vi.fn(async () => {}), hide: vi.fn(async () => {}) }
  const save = vi.fn()
  const service = createCameraWindow({ layer, getCover: () => at.cover, getSources: () => at.sources, obsReady: () => at.ready, initial: DEFAULT_CAMERA_WINDOW_PLACE, save, onChange: vi.fn() })
  const cover = (next: SlideCover) => {
    at.cover = next
    service.check()
  }
  service.check()
  return { at, layer, save, service, cover }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('cửa sổ nhỏ của camera khi slide toàn màn hình (Daniel chốt 30/12)', () => {
  it('slide toàn màn hình thì hiện hàng nút, bắt đầu ở Tắt; bấm Bật mới dựng trong OBS', async () => {
    const { service, layer } = setup()
    expect(service.getState()).toMatchObject({ available: true, on: false })
    expect(layer.show).not.toHaveBeenCalled()
    await service.update({ on: true })
    expect(layer.show).toHaveBeenCalledWith('Cảnh 1', DEFAULT_CAMERA_WINDOW_PLACE)
    expect(service.isShowing()).toBe(true)
  })

  it('đổi cách hiện slide thì tắt ngay; toàn màn hình lại thì vẫn Tắt', async () => {
    const { service, layer, cover } = setup()
    await service.update({ on: true })
    cover('off')
    await vi.advanceTimersByTimeAsync(0)
    expect(layer.hide).toHaveBeenLastCalledWith()
    expect(service.getState()).toMatchObject({ available: false, on: false })
    cover('full')
    expect(service.getState()).toMatchObject({ available: true, on: false })
  })

  it('đổi bài hụt một chút thì giữ nguyên, dừng chiếu hẳn thì tắt', async () => {
    const { service, cover } = setup()
    await service.update({ on: true })
    cover('idle')
    await vi.advanceTimersByTimeAsync(HIDE_MS - 50)
    cover('full')
    await vi.advanceTimersByTimeAsync(FORGET_MS)
    expect(service.isShowing()).toBe(true)

    cover('idle')
    await vi.advanceTimersByTimeAsync(HIDE_MS)
    expect(service.isShowing()).toBe(false)
    cover('full') // bài sau lên chậm: hiện lại
    expect(service.isShowing()).toBe(true)
    cover('idle')
    await vi.advanceTimersByTimeAsync(FORGET_MS)
    cover('full')
    expect(service.getState().on).toBe(false)
  })

  it('đổi góc / cỡ thì nhớ lại; đổi nguồn thì cửa sổ nhỏ đi theo', async () => {
    const { service, save, layer } = setup()
    await service.update({ on: true })
    await service.update({ corner: 'top-left' })
    expect(save).toHaveBeenCalledWith({ corner: 'top-left', size: 'medium' })
    expect(layer.show).toHaveBeenLastCalledWith('Cảnh 1', { corner: 'top-left', size: 'medium' })
    layer.show.mockClear()
    service.follow()
    await vi.advanceTimersByTimeAsync(0)
    expect(layer.show).toHaveBeenCalledTimes(1)
  })

  it('không bật được khi slide chưa toàn màn hình, hoặc chưa có hình nào đang chiếu', async () => {
    const { service, at, cover } = setup()
    at.sources = source(false)
    await expect(service.update({ on: true })).rejects.toThrow('Chưa có hình nào')
    cover('off')
    await expect(service.update({ on: true })).rejects.toThrow('chưa chiếu toàn màn hình')
  })

  it('OBS từ chối thì về Tắt và báo lỗi', async () => {
    const { service, layer } = setup()
    layer.show.mockRejectedValueOnce(new Error('x'))
    await expect(service.update({ on: true })).rejects.toThrow('OBS chưa làm được')
    expect(service.getState().on).toBe(false)
  })
})
