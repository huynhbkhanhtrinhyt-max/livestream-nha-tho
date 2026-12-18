import { describe, expect, it, vi } from 'vitest'
import { MAX_CAMERAS, createCameraService, type Camera } from './cameraService'

function setup(initial: Camera[] = []) {
  const save = vi.fn<(c: Camera[]) => void>()
  let n = 0
  const cameras = createCameraService({
    initial,
    save,
    randomToken: () => `token${++n}`.padEnd(24, '0'),
    now: () => 1000,
  })
  return { cameras, save }
}

describe('cameraService', () => {
  it('tạo điện thoại đầu tiên: dt1 / cam1 và lưu file', () => {
    const { cameras, save } = setup()
    const camera = cameras.create()
    expect(camera).toMatchObject({ id: 'dt1', name: 'Điện thoại 1', path: 'cam1', createdAt: 1000 })
    expect(camera.token).toHaveLength(24)
    expect(save).toHaveBeenCalledWith([camera])
  })

  it('lấy số nhỏ nhất chưa dùng sau khi xoá', () => {
    const { cameras } = setup()
    cameras.create()
    const second = cameras.create()
    cameras.create()
    cameras.remove(second.id)
    expect(cameras.create().path).toBe('cam2')
    expect(cameras.list().map((c) => c.path)).toEqual(['cam1', 'cam2', 'cam3'])
  })

  it('đủ 8 thì báo phải xoá bớt', () => {
    const { cameras } = setup()
    for (let i = 0; i < MAX_CAMERAS; i++) cameras.create()
    expect(() => cameras.create()).toThrow('Đã đủ 8 điện thoại. Xoá bớt rồi thêm lại.')
  })

  it('byToken đúng token mới trả camera', () => {
    const { cameras } = setup()
    const camera = cameras.create()
    expect(cameras.byToken(camera.token)?.id).toBe('dt1')
    expect(cameras.byToken('sai')).toBeNull()
    expect(cameras.byToken(camera.token.replace(/.$/, 'x'))).toBeNull()
  })

  it('setPublishing báo thay đổi 1 lần, xoá camera thì hết gửi', () => {
    const { cameras } = setup()
    const camera = cameras.create()
    const listener = vi.fn()
    cameras.onChange(listener)
    cameras.setPublishing(camera.id, true)
    cameras.setPublishing(camera.id, true)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(cameras.isPublishing(camera.id)).toBe(true)
    cameras.remove(camera.id)
    expect(cameras.isPublishing(camera.id)).toBe(false)
  })
})
