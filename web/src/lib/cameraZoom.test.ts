import { describe, expect, it } from 'vitest'
import { formatZoom, nudgeZoom, readZoomRange, stepToZoom, ZOOM_STEPS, zoomToStep } from './cameraZoom'

const track = (zoom?: unknown) => ({ getCapabilities: () => ({ zoom }) as MediaTrackCapabilities })
const range = { min: 0.5, max: 8 }

describe('readZoomRange', () => {
  it('đọc khoảng zoom của điện thoại; không cho chỉnh thì null', () => {
    expect(readZoomRange(track({ min: 0.5, max: 8, step: 0.1 }))).toEqual(range)
    expect(readZoomRange(track())).toBeNull()
    expect(readZoomRange(track({ min: 1, max: 1 }))).toBeNull()
    expect(readZoomRange(undefined)).toBeNull()
  })
})

describe('thanh kéo', () => {
  it('hai đầu đúng bằng xa nhất / gần nhất, giữa thanh = trung bình nhân', () => {
    expect(stepToZoom(0, range)).toBe(0.5)
    expect(stepToZoom(ZOOM_STEPS, range)).toBe(8)
    expect(stepToZoom(50, range)).toBeCloseTo(2)
    for (const step of [0, 13, 50, 100]) expect(zoomToStep(stepToZoom(step, range), range)).toBe(step)
  })

  it('bấm − / + không vượt giới hạn của máy', () => {
    expect(nudgeZoom(1, 1, range)).toBe(1.25)
    expect(nudgeZoom(7.9, 1, range)).toBe(8)
    expect(nudgeZoom(0.5, -1, range)).toBe(0.5)
  })
})

describe('formatZoom', () => {
  it('hiện kiểu 2,5×, kể cả máy tính theo phần trăm', () => {
    expect(formatZoom(2.5, range)).toBe('2,5×')
    expect(formatZoom(250, { min: 100, max: 400 })).toBe('2,5×')
  })
})
