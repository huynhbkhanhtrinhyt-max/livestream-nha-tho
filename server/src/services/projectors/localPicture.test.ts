import { describe, expect, it } from 'vitest'
import type { ProjectionMode, ShowSlide } from '../../../../shared/protocol'
import { localDisplay, planStage, plainSlide, type StageSituation } from './localPicture'
import type { ProjectorDevice } from './projectorDisplay'

const slide: ShowSlide = { items: [], color: null, background: null }
const own = { slide, key: 'bai|0' }
const device = (app: 'powerpoint' | 'freeshow'): ProjectorDevice => ({
  id: 'x', name: 'Máy chính', app, online: true, problem: null, showing: true, slideChangedAt: 0, image: null,
  slide: { text: 'Chúa yêu người nên đến dương trần,\nChúa yêu người đã hy sinh.', index: 2, total: 9, ctx: { app } },
})
const at = (mode: ProjectionMode, patch: Partial<StageSituation> = {}): StageSituation => ({
  settings: { screenId: null, mode, corner: 'top-right', size: 'medium' },
  alone: true, device: device('powerpoint'), own: null, photo: '/anh', copy: null, now: 0, hasPicture: true, slideShown: true, canMirror: true, cameraWindow: false, ...patch,
})

describe('chưa mở OBS: máy chiếu giống hệt khung Xem live', () => {
  it('Tắt: chỉ ảnh / video, che slide PowerPoint', () => {
    expect(planStage(at('off'))).toEqual({ on: true, front: true, picture: true, display: null, mirror: false })
    expect(planStage(at('off', { hasPicture: false }))).toMatchObject({ on: true, picture: false })
  })
  it('Lời tự động: ảnh / video + lời', () => {
    expect(planStage(at('lyrics'))).toMatchObject({ on: true, front: true, picture: true, display: { kind: 'lyrics' } })
  })
  it('Cửa sổ nhỏ: ảnh / video + ảnh slide ở góc', () => {
    expect(planStage(at('window')).display).toEqual({ kind: 'photo', size: 'window', corner: 'top-right', scale: 'medium', url: '/anh' })
  })
  it('Toàn màn hình: slide PowerPoint thật nằm trên, ảnh / video chờ ở dưới; khung Xem live vẽ ảnh slide', () => {
    expect(planStage(at('full'))).toEqual({ on: true, front: false, picture: true, display: null, mirror: false })
    expect(localDisplay(at('full'))).toMatchObject({ kind: 'photo', size: 'full' })
  })
  it('Dừng chiếu: còn ảnh / video ở mọi nút; chưa chọn ảnh / video thì ẩn hẳn', () => {
    for (const mode of ['off', 'lyrics', 'window', 'full'] as const) {
      const stopped = { slideShown: false, device: null }
      expect(planStage(at(mode, stopped))).toEqual({ on: true, front: true, picture: true, display: null, mirror: false })
      expect(planStage(at(mode, { ...stopped, hasPicture: false })).on).toBe(false)
    }
  })
  it('bài FreeShow tự chiếu: Toàn màn hình thì vẽ kín, Cửa sổ nhỏ thì vẽ ở góc', () => {
    const show = { own, device: device('freeshow'), slideShown: false }
    expect(planStage(at('full', show))).toMatchObject({ front: true, display: { kind: 'show', size: 'full', key: 'bai|0' } })
    expect(planStage(at('window', show))).toMatchObject({ front: true, display: { kind: 'show', size: 'window' } })
    expect(planStage(at('off', show))).toMatchObject({ on: true, display: null })
  })
  it('FreeShow đang mở: khung Xem live vẽ lại theo file bài hát', () => {
    expect(localDisplay(at('full', { device: device('freeshow'), copy: { slide, key: 'k' } }))).toMatchObject({ kind: 'show', size: 'full', key: 'k' })
  })
})

describe('đang mở OBS: chỉ Lời tự động làm máy chiếu đổi', () => {
  it('Cửa sổ nhỏ: máy chiếu y hệt hình đang phát, kể cả camera hoặc đã dừng chiếu', () => {
    const show = { alone: false, own, device: device('freeshow'), slideShown: false }
    for (const patch of [{ alone: false }, { alone: false, hasPicture: false }, { alone: false, slideShown: false, device: null }, show]) {
      expect(planStage(at('window', patch))).toEqual({ on: false, front: true, picture: false, display: null, mirror: true })
    }
    for (const mode of ['off', 'lyrics', 'full'] as const) expect(planStage(at(mode, show)).mirror).toBe(false)
  })
  it('Toàn màn hình + cửa sổ nhỏ của camera: máy chiếu cũng y hệt khung Xem live (Daniel chốt 30/12)', () => {
    const on = { alone: false, cameraWindow: true }
    expect(planStage(at('full', on)).mirror).toBe(true)
    expect(planStage(at('full', { ...on, own })).mirror).toBe(true)
    expect(planStage(at('off', on)).mirror).toBe(false)
    expect(planStage(at('full', { ...on, canMirror: false })).mirror).toBe(false)
  })
  it('không làm gương được (Windows cũ, OBS vừa mất) thì Cửa sổ nhỏ cũng là slide gốc', () => {
    expect(planStage(at('window', { alone: false, canMirror: false }))).toMatchObject({ on: false, mirror: false })
  })
  it('Tắt, Toàn màn hình: máy chiếu là slide gốc, phần mềm tránh ra; OBS quay thẳng máy chiếu nên không vẽ gì', () => {
    for (const mode of ['off', 'window', 'full'] as const) {
      expect(planStage(at(mode, { alone: false, canMirror: false })).on).toBe(false)
      expect(localDisplay(at(mode, { alone: false }))).toBeNull()
    }
  })
  it('Lời tự động: ảnh / video + lời', () => {
    expect(planStage(at('lyrics', { alone: false }))).toMatchObject({ on: true, front: true, picture: true, display: { kind: 'lyrics' } })
  })
  it('bài FreeShow tự chiếu: máy chiếu luôn thấy nguyên slide, trừ Lời tự động; OBS vẽ theo nút', () => {
    const show = { alone: false, own, device: device('freeshow'), slideShown: false, canMirror: false }
    for (const mode of ['off', 'window', 'full'] as const) expect(planStage(at(mode, show))).toMatchObject({ on: true, front: true, picture: false, display: { kind: 'show', size: 'full' } })
    expect(planStage(at('lyrics', show)).display).toMatchObject({ kind: 'lyrics' })
    expect(localDisplay(at('window', show))).toMatchObject({ kind: 'show', size: 'window' })
    expect(localDisplay(at('off', show))).toBeNull()
  })
})

it('không thấy file bài hát thì vẽ chữ trắng', () => {
  expect(plainSlide('a\nb').items[0].lines.map(({ text }) => text[0].value)).toEqual(['a', 'b'])
})
