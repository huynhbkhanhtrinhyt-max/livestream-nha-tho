import { describe, expect, it } from 'vitest'
import { availableQualities, availableRates, bitrateFor, clampQuality, formatFrameSize, limitQuality, QUALITY_LEVELS, readFrameSize, sendSettings, toCameraMode } from './cameraQuality'

const limits = (width: number, height: number) => ({ width: { max: width }, height: { max: height } })

describe('availableQualities', () => {
  it('camera 4K có đủ 4 mức, cầm dọc hay ngang như nhau', () => {
    expect(availableQualities(limits(4032, 3024))).toEqual(['720', '1080', '1440', '2160'])
    expect(availableQualities(limits(2160, 3840))).toEqual(['720', '1080', '1440', '2160'])
  })

  it('camera chỉ tới 1080p / 720p / thấp hơn', () => {
    expect(availableQualities(limits(1920, 1080))).toEqual(['720', '1080'])
    expect(availableQualities(limits(1280, 960))).toEqual(['720'])
    expect(availableQualities(limits(640, 480))).toEqual(['720'])
  })

  it('trình duyệt không cho biết giới hạn → như trước (720p, 1080p)', () => {
    expect(availableQualities(null)).toEqual(['720', '1080'])
    expect(availableQualities({ width: {} })).toEqual(['720', '1080'])
  })
})

describe('availableRates', () => {
  it('camera quay được 60 (hoặc 50, 59,94) → chọn được 30 / 60', () => {
    for (const max of [50, 59.94, 60, 120, 240]) expect(availableRates({ frameRate: { max } })).toEqual([30, 60])
  })

  it('camera chỉ 30, hoặc trình duyệt không cho biết → chỉ 30', () => {
    expect(availableRates({ frameRate: { max: 30 } })).toEqual([30])
    expect(availableRates({ frameRate: {} })).toEqual([30])
    expect(availableRates(null)).toEqual([30])
  })
})

describe('readFrameSize + formatFrameSize', () => {
  const stream = (settings: MediaTrackSettings) => ({ getVideoTracks: () => [{ getSettings: () => settings } as MediaStreamTrack] })
  it('ghi đúng số đo thật của điện thoại', () => {
    const size = readFrameSize(stream({ width: 1920, height: 1080, frameRate: 59.94 }))
    expect(size && formatFrameSize(size)).toBe('1920×1080 · 60 hình/giây')
    expect(formatFrameSize({ width: 1280, height: 720 })).toBe('1280×720')
    expect(readFrameSize(stream({}))).toBeNull()
    expect(readFrameSize(null)).toBeNull()
  })
})

describe('clampQuality', () => {
  it('đổi sang camera trước kém hơn → mức cao nhất nó có', () => {
    expect(clampQuality('2160', ['720', '1080'])).toBe('1080')
    expect(clampQuality('720', ['720', '1080'])).toBe('720')
  })
})

describe('bitrateFor', () => {
  it('theo cỡ hình thật, chưa biết thì theo mức đã chọn', () => {
    expect(bitrateFor({ width: 1920, height: 1080 }, '2160')).toBe(QUALITY_LEVELS['1080'].bitrate)
    expect(bitrateFor({ width: 2160, height: 3840 }, '2160')).toBe(QUALITY_LEVELS['2160'].bitrate)
    expect(bitrateFor(null, '1440')).toBe(QUALITY_LEVELS['1440'].bitrate)
  })

  it('quay 60 hình/giây thật thì cho gửi nhiều hơn 1,5 lần', () => {
    expect(bitrateFor({ width: 1280, height: 720, rate: 60 }, '720')).toBe(QUALITY_LEVELS['720'].bitrate * 1.5)
    expect(bitrateFor({ width: 1280, height: 720, rate: 30 }, '720')).toBe(QUALITY_LEVELS['720'].bitrate)
  })
})

describe('người vận hành giới hạn độ nét', () => {
  const uhd = { width: 3840, height: 2160, rate: 30 }

  it('mức chọn cao hơn giới hạn thì hạ, thấp hơn thì giữ', () => {
    expect(limitQuality('2160', '1080')).toBe('1080')
    expect(limitQuality('720', '1080')).toBe('720')
    expect(limitQuality('2160', null)).toBe('2160')
  })

  it('đang quay 4K, giới hạn 1080p: thu nhỏ 2 lần lúc gửi + trần tốc độ của 1080p', () => {
    expect(sendSettings(uhd, '2160', '1080')).toEqual({ scaleDown: 2, maxBitrate: QUALITY_LEVELS['1080'].bitrate })
    expect(sendSettings({ width: 2160, height: 3840 }, '2160', '720')).toEqual({ scaleDown: 3, maxBitrate: QUALITY_LEVELS['720'].bitrate })
  })

  it('không giới hạn, hoặc đang quay thấp hơn giới hạn: giữ nguyên', () => {
    expect(sendSettings(uhd, '2160', null)).toEqual({ scaleDown: 1, maxBitrate: QUALITY_LEVELS['2160'].bitrate })
    expect(sendSettings({ width: 1280, height: 720 }, '720', '1080').scaleDown).toBe(1)
    expect(sendSettings(null, '2160', '1080')).toEqual({ scaleDown: 1, maxBitrate: QUALITY_LEVELS['1080'].bitrate })
  })

  it('báo máy chính: số hình/giây dao động nhẹ thì làm tròn 30 / 60, chưa đo được thì null', () => {
    expect([28, 31, 58, 15].map((rate) => toCameraMode({ ...uhd, rate }).rate)).toEqual([30, 30, 60, 15])
    expect(toCameraMode({ ...uhd, rate: 0 }).rate).toBeNull()
  })
})
