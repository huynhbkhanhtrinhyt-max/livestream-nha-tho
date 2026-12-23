import { describe, expect, it } from 'vitest'
import { nextPreviewWait, NORMAL_MS, SMOOTH_MS } from './previewPace'

describe('nextPreviewWait', () => {
  it('máy chính, OBS chụp nhanh (13 ms) → đủ ~8 hình/giây', () => {
    expect(nextPreviewWait(true, 13) + 13).toBe(SMOOTH_MS)
  })

  it('OBS chụp chậm → tự hỏi thưa lại, không quá 1 giây', () => {
    expect(nextPreviewWait(true, 200)).toBe(200)
    expect(nextPreviewWait(true, 5_000)).toBe(NORMAL_MS)
  })

  it('máy khác luôn ~1 hình/giây', () => {
    expect(nextPreviewWait(false, 13)).toBe(NORMAL_MS)
  })
})
