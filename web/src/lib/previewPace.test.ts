import { describe, expect, it } from 'vitest'
import { createPlayout, SMOOTH_DELAY_MS, takeDue } from './previewPace'

const FRAME = 1000 / 30

describe('createPlayout', () => {
  it('ảnh tới lệch nhịp ±15 ms vẫn vẽ đều 33 ms, và luôn tới kịp trước giờ vẽ', () => {
    const playout = createPlayout()
    const late = [0, 14, 3, 15, 1, 9, 0, 12, 15, 2]
    const plan = Array.from({ length: 60 }, (_, i) => {
      const arrivedAt = 70_000 + i * FRAME + late[i % late.length]
      return { arrivedAt, drawAt: playout(500 + i * FRAME, arrivedAt) }
    })
    for (let i = 1; i < plan.length; i++) expect(plan[i].drawAt - plan[i - 1].drawAt).toBeCloseTo(FRAME, 5)
    for (const { arrivedAt, drawAt } of plan) {
      expect(drawAt).toBeGreaterThan(arrivedAt)
      expect(drawAt - arrivedAt).toBeLessThanOrEqual(SMOOTH_DELAY_MS)
    }
  })

  it('server bật lại (đồng hồ khác hẳn) thì tính lại, không đứng hình', () => {
    const playout = createPlayout()
    playout(900_000, 1000)
    expect(playout(10, 2000)).toBe(2000 + SMOOTH_DELAY_MS)
  })
})

describe('takeDue', () => {
  it('chưa tới giờ thì chờ; trễ nhiều hình thì vẽ hình mới nhất, bỏ hình cũ', () => {
    const queue = [{ drawAt: 10 }, { drawAt: 30 }, { drawAt: 20 }, { drawAt: 60 }]
    expect(takeDue(queue, 5)).toEqual({ due: null, skipped: [], rest: queue })
    expect(takeDue(queue, 40)).toEqual({ due: { drawAt: 30 }, skipped: [{ drawAt: 10 }, { drawAt: 20 }], rest: [{ drawAt: 60 }] })
  })
})
