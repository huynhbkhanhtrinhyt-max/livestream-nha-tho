import { describe, expect, it } from 'vitest'
import type { PlayerStats } from './types'
import { BAD_SAMPLES_TO_WEAK, GOOD_SAMPLES_TO_CLEAR, createQualityTracker } from './viewerQuality'

const sample = (patch: Partial<PlayerStats> = {}): PlayerStats => ({
  video: 'good',
  audioLevel: null,
  network: 'good',
  latencyMs: 100,
  ...patch,
})

describe('createQualityTracker', () => {
  it('chỉ báo yếu sau vài lần đo xấu liên tiếp', () => {
    const tracker = createQualityTracker()
    for (let i = 1; i < BAD_SAMPLES_TO_WEAK; i++) expect(tracker.push(sample({ network: 'poor' }))).toBe('good')
    expect(tracker.push(sample({ video: 'poor' }))).toBe('weak')
  })

  it('1 lần đo xấu lẻ không tính; hết yếu sau vài lần tốt liên tiếp', () => {
    const tracker = createQualityTracker()
    tracker.push(sample({ network: 'poor' }))
    tracker.push(sample())
    tracker.push(sample({ network: 'poor' }))
    expect(tracker.push(sample())).toBe('good')
    for (let i = 0; i < BAD_SAMPLES_TO_WEAK; i++) tracker.push(sample({ network: 'poor' }))
    for (let i = 1; i < GOOD_SAMPLES_TO_CLEAR; i++) expect(tracker.push(sample({ network: 'fair' }))).toBe('weak')
    expect(tracker.push(sample())).toBe('good')
  })

  it('HLS không đo được mạng (null) thì chấm theo hình', () => {
    const tracker = createQualityTracker()
    for (let i = 0; i < BAD_SAMPLES_TO_WEAK; i++) tracker.push(sample({ network: null }))
    expect(tracker.push(sample({ network: null }))).toBe('good')
  })
})
