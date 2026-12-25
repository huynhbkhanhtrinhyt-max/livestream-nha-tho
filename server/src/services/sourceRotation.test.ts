import { describe, expect, it, vi } from 'vitest'
import type { ObsSources } from '../../../shared/protocol'
import { ServiceError } from '../lib/serviceError'
import { createSourceRotation, type StoredRotations } from './sourceRotation'
import type { ItemTransform } from './sourceTransform'

/** Camera USB phủ kín khung 1080p, đặt bằng scale như OBS mặc định. */
const FULL: ItemTransform = {
  positionX: 0, positionY: 0, rotation: 0, scaleX: 1, scaleY: 1, alignment: 5,
  boundsType: 'OBS_BOUNDS_NONE', boundsAlignment: 0, boundsWidth: 0, boundsHeight: 0,
  sourceWidth: 1920, sourceHeight: 1080, cropLeft: 0, cropRight: 0, cropTop: 0, cropBottom: 0,
}

function setup(initialTransform: Partial<ItemTransform> = {}, stored: StoredRotations = {}) {
  let transform: ItemTransform = { ...FULL, ...initialTransform }
  let saved = stored
  const sets: Record<string, unknown>[] = []
  const request = vi.fn(async (type: string, data?: Record<string, unknown>) => {
    if (type === 'GetSceneItemTransform') return { sceneItemTransform: transform }
    if (type === 'SetSceneItemTransform') {
      const next = data?.sceneItemTransform as Partial<ItemTransform>
      // obs-websocket từ chối khung giới hạn nhỏ hơn 1.
      for (const size of [next.boundsWidth, next.boundsHeight]) if (size !== undefined && size < 1) throw new Error('boundsWidth must be >= 1')
      sets.push(next)
      transform = { ...transform, ...next }
      return {}
    }
    throw new Error(`không mong đợi ${type}`)
  })
  const sources: ObsSources = {
    scene: 'Scene',
    items: [
      { id: 5, name: 'Video Capture Device', kind: 'camera', visible: true, rotation: 0, zoom: 100 },
      { id: 31, name: 'Điện thoại 1 (camera)', kind: 'browser', visible: false, rotation: 0, zoom: 100 },
    ],
  }
  const refresh = vi.fn(async () => {})
  const batch = vi.fn(async (_requests: Array<{ requestType: string }>) => {})
  const rotatePhone = vi.fn((name: string) => name.startsWith('Điện thoại'))
  const service = createSourceRotation({ request, batch, getSources: () => sources, rotatePhone, initial: stored, save: (next) => void (saved = next), refresh })
  return { service, batch, request, sets, refresh, rotatePhone, transform: () => transform, saved: () => saved }
}

describe('sourceRotation', () => {
  it('camera phủ kín khung xoay 90°: nằm gọn giữa khung, về 0° thì y như cũ', async () => {
    const t = setup()
    await t.service.rotate(5, 90)
    expect(t.sets[0]).toEqual({
      rotation: 90, alignment: 0, positionX: 960, positionY: 540,
      boundsType: 'OBS_BOUNDS_SCALE_INNER', boundsAlignment: 0, boundsWidth: 1080, boundsHeight: 1920,
    })
    expect(Object.keys(t.saved())).toEqual(['Scene\nVideo Capture Device'])
    await t.service.rotate(5, 0)
    expect(t.transform()).toMatchObject({ positionX: 0, positionY: 0, rotation: 0, scaleX: 1, scaleY: 1, alignment: 5, boundsType: 'OBS_BOUNDS_NONE' })
    expect(t.saved()).toEqual({})
    expect(t.refresh).toHaveBeenCalledTimes(2)
  })

  it('bấm ⟳ liên tục: luôn tính từ chỗ gốc, không trôi hay nhỏ dần', async () => {
    const t = setup({ positionX: 1400, positionY: 40, scaleX: 0.25, scaleY: 0.25 })
    await Promise.all([90, 180, 270].map((degrees) => t.service.rotate(5, degrees)))
    expect(t.sets.map((s) => [s.rotation, s.positionX, s.positionY, s.boundsWidth, s.boundsHeight])).toEqual([
      [90, 1640, 175, 270, 480],
      [180, 1640, 175, 480, 270],
      [270, 1640, 175, 270, 480],
    ])
  })

  it('nghiêng 5°: phóng to để không lộ góc đen', async () => {
    const t = setup()
    await t.service.rotate(5, 5)
    expect(t.sets[0].boundsWidth).toBeCloseTo(1920 * 1.1511, 0)
    expect(t.sets[0].boundsHeight).toBeCloseTo(1080 * 1.1511, 0)
  })

  it('nguồn có khung giới hạn (Chrome cho live) giữ khung đó khi về 0°', async () => {
    const t = setup({ boundsType: 'OBS_BOUNDS_SCALE_INNER', boundsWidth: 1920, boundsHeight: 1080, sourceWidth: 1600, sourceHeight: 900 })
    await t.service.rotate(5, 180)
    await t.service.rotate(5, 0)
    expect(t.transform()).toMatchObject({ rotation: 0, alignment: 5, positionX: 0, boundsWidth: 1920, boundsHeight: 1080 })
  })

  it('đã bị xoay tay trong OBS (phần mềm không biết chỗ cũ): giữ đúng tâm và cỡ, không nhảy ra toàn khung', async () => {
    // Camera nhỏ 480×270 ở góc dưới phải, neo góc trên trái, xoay tay 180° nên hình nằm về phía trên trái của điểm neo.
    const t = setup({ rotation: 180, positionX: 1880, positionY: 1040, scaleX: 0.25, scaleY: 0.25 })
    await t.service.rotate(5, 0)
    expect(t.sets[0]).toMatchObject({ rotation: 0, alignment: 0, scaleX: 0.25 })
    expect(t.sets[0].positionX).toBeCloseTo(1640)
    expect(t.sets[0].positionY).toBeCloseTo(905)
    const turned = setup({ rotation: 90, positionX: 1000, positionY: 200, scaleX: 0.25, scaleY: 0.25 })
    await turned.service.rotate(5, 180)
    expect(turned.sets[0].positionX).toBeCloseTo(865)
    expect(turned.sets[0].positionY).toBeCloseTo(440)
    expect(turned.sets[0]).toMatchObject({ boundsWidth: 480, boundsHeight: 270 })
  })

  it('bật lại hệ thống vẫn nhớ chỗ cũ', async () => {
    const first = setup({ positionX: 100 })
    await first.service.rotate(5, 90)
    const second = setup(first.transform(), first.saved())
    await second.service.rotate(5, 0)
    expect(second.transform()).toMatchObject({ rotation: 0, positionX: 100, alignment: 5, boundsType: 'OBS_BOUNDS_NONE' })
  })

  it('điện thoại làm camera: xoay trong trang /xem-camera, không đụng OBS', async () => {
    const t = setup()
    await t.service.rotate(31, 90)
    expect(t.rotatePhone).toHaveBeenCalledWith('Điện thoại 1 (camera)', 90)
    expect(t.request).not.toHaveBeenCalled()
  })

  it('nguồn chưa có hình / không có trong cảnh: báo lỗi, lần bấm sau vẫn chạy', async () => {
    const t = setup({ sourceWidth: 0, sourceHeight: 0 })
    await expect(t.service.rotate(5, 90)).rejects.toThrow(ServiceError)
    await expect(t.service.rotate(99, 90)).rejects.toThrow(ServiceError)
    await expect(t.service.rotate(31, 90)).resolves.toMatchObject({ scene: 'Scene' })
    expect(t.sets).toEqual([])
  })

  it('zoom: chạy từ từ khi đang chiếu, hình vẫn đúng chỗ cũ; về 100% thì y như trước', async () => {
    const t = setup({ positionX: 1400, positionY: 40, scaleX: 0.25, scaleY: 0.25 })
    await t.service.zoom(5, { zoom: 200 })
    expect(t.batch).toHaveBeenCalledTimes(1)
    expect(t.sets[0]).toMatchObject({ positionX: 1640, positionY: 175, boundsWidth: 480, boundsHeight: 270, cropLeft: 480, cropRight: 480 })
    expect(t.service.zoomOf('Scene', 'Video Capture Device', t.transform())).toBe(200)
    await t.service.zoom(5, { look: 'right' })
    expect(t.transform().cropLeft).toBeGreaterThan(480)
    await t.service.zoom(5, { zoom: 100 })
    expect(t.transform()).toMatchObject({ positionX: 1400, positionY: 40, scaleX: 0.25, alignment: 5, boundsType: 'OBS_BOUNDS_NONE', cropLeft: 0, cropRight: 0 })
    expect(t.saved()).toEqual({})
  })

  it('vừa xoay vừa zoom: cái này không làm mất cái kia', async () => {
    const t = setup()
    await t.service.zoom(5, { zoom: 150 })
    await t.service.rotate(5, 90)
    expect(t.transform()).toMatchObject({ rotation: 90, cropLeft: 320, cropRight: 320 })
    await t.service.zoom(5, { zoom: 100 })
    expect(t.transform()).toMatchObject({ rotation: 90, cropLeft: 0, boundsWidth: 1080, boundsHeight: 1920 })
    await t.service.rotate(5, 0)
    expect(t.transform()).toMatchObject({ rotation: 0, boundsType: 'OBS_BOUNDS_NONE' })
  })

  it('điện thoại: zoom trong OBS như nguồn khác; nguồn mới cùng tên hoặc cắt tay trong OBS thì tính lại từ 100%', async () => {
    const t = setup()
    await t.service.zoom(31, { zoom: 200 })
    expect(t.rotatePhone).not.toHaveBeenCalled()
    expect(t.batch).not.toHaveBeenCalled() // đang ẩn: không cần chạy từ từ
    expect(t.service.zoomOf('Scene', 'Điện thoại 1 (camera)', t.transform())).toBe(200)
    expect(t.service.zoomOf('Scene', 'Điện thoại 1 (camera)', FULL)).toBe(100)
    expect(t.service.zoomOf('Scene', 'Điện thoại 1 (camera)', undefined)).toBe(100)
  })

  it('OBS không chạy được lô lệnh: vẫn zoom đúng', async () => {
    const t = setup()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    t.batch.mockRejectedValue(new Error('OBS lỗi'))
    await t.service.zoom(5, { zoom: 200 })
    expect(t.transform().cropLeft).toBe(480)
  })
})
