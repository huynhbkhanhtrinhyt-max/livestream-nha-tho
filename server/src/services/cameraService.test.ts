import { describe, expect, it, vi } from 'vitest'
import { MAX_CAMERAS, TOKEN_ALPHABET, TOKEN_LENGTH, createCameraService, type Camera } from './cameraService'

function setup(initial: Camera[] = [], randomToken?: () => string) {
  const save = vi.fn<(c: Camera[]) => void>()
  let n = 0
  const cameras = createCameraService({
    initial,
    save,
    randomToken: randomToken ?? (() => `tok${String(++n).padStart(3, '0')}`),
    now: () => 1000,
  })
  return { cameras, save }
}

describe('cameraService', () => {
  it('tạo điện thoại đầu tiên: dt1 / cam1 và lưu file', () => {
    const { cameras, save } = setup()
    const camera = cameras.create()
    expect(camera).toMatchObject({ id: 'dt1', name: 'Điện thoại 1', path: 'cam1', createdAt: 1000 })
    expect(camera.token).toHaveLength(6)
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

  it('mã mặc định: 6 ký tự, không có ký tự dễ nhầm', () => {
    const real = createCameraService({ initial: [], save: () => {} }).create()
    expect(real.token).toHaveLength(TOKEN_LENGTH)
    expect([...real.token].every((ch) => TOKEN_ALPHABET.includes(ch))).toBe(true)
    expect(TOKEN_ALPHABET).not.toMatch(/[01ilo]/)
  })

  it('mã kiểu cũ 24 ký tự trong file được đổi sang mã ngắn và lưu lại', () => {
    const old: Camera = { id: 'dt1', name: 'Điện thoại 1', path: 'cam1', token: '34f27b86787b8ca2497ce204', createdAt: 1 }
    const { cameras, save } = setup([old], () => 'k7m4xa')
    expect(cameras.list()[0]).toMatchObject({ id: 'dt1', token: 'k7m4xa' })
    expect(save).toHaveBeenCalledTimes(1)
    expect(cameras.byToken(old.token)).toBeNull()
  })

  it('mã ngắn đúng chuẩn thì giữ nguyên, không lưu lại', () => {
    const ok: Camera = { id: 'dt1', name: 'Điện thoại 1', path: 'cam1', token: 'k7m4xa', createdAt: 1 }
    const { cameras, save } = setup([ok])
    expect(cameras.byToken('k7m4xa')?.id).toBe('dt1')
    expect(save).not.toHaveBeenCalled()
  })
})
