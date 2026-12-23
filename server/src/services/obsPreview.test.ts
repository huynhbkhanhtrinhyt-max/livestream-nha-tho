import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { unpackPreviewFrame } from '../../../shared/previewFrame'
import { createObsPreview, framesToWait, PREVIEW_WIDTH, REPLY_TIMEOUT_MS, RETRY_MS, steadyTime } from './obsPreview'

const FRAME_30 = 1000 / 30
const FRAME_60 = 1000 / 60

describe('framesToWait', () => {
  it('máy khoẻ: OBS 30 hình/giây chụp mọi khung, OBS 60 thì cách 1 khung (vẫn ~30 hình/giây)', () => {
    expect(framesToWait(12.5, FRAME_30)).toBe(1)
    expect(framesToWait(12.5, FRAME_60)).toBe(2)
    expect(framesToWait(0, FRAME_30)).toBe(1)
  })

  it('máy chậm: chụp thưa lại, OBS luôn còn thời gian vẽ hình', () => {
    for (const took of [22, 30, 45, 80, 200]) {
      // Chụp xong giữa khung thì khung kế tiếp là 1: một vòng = số khung đã trôi qua lúc chụp + số khung chờ.
      const cycleMs = (Math.floor(took / FRAME_30) + framesToWait(took, FRAME_30)) * FRAME_30
      expect(took / cycleMs).toBeLessThanOrEqual(0.61)
    }
  })
})

describe('steadyTime', () => {
  it('nhịp đo lệch ±15 ms → giờ của hình vẫn đều, không trôi khỏi giờ thật', () => {
    const late = [0, 14, 3, 15, 1, 9, 0, 12, 15, 2]
    let time: number | null = null
    for (let i = 0; i < 300; i++) {
      const measured = 1000 + i * FRAME_30 + late[i % late.length]
      const next = steadyTime(time, measured, FRAME_30)
      if (time !== null) expect(Math.abs(next - time - FRAME_30)).toBeLessThan(1.5)
      expect(Math.abs(next - measured)).toBeLessThan(17)
      time = next
    }
  })

  it('đứng 1 lúc rồi chụp tiếp: nhảy đúng số nhịp', () => {
    expect(steadyTime(1000, 1000 + 10 * FRAME_30, FRAME_30)).toBeCloseTo(1000 + 10 * FRAME_30, 1)
  })
})

function setup(scene: string | null = 'Camera 1') {
  let current = scene
  let picture = 'a'
  const request = vi.fn(async (type: string, _data?: Record<string, unknown>): Promise<unknown> =>
    type === 'GetVideoSettings'
      ? { fpsNumerator: 30, fpsDenominator: 1 }
      : { imageData: `data:image/jpg;base64,${Buffer.from(picture).toString('base64')}` },
  )
  // Mỗi lô lệnh Sleep = 1 khung hình của OBS.
  const batch = vi.fn(async () => new Promise((resolve) => setTimeout(resolve, FRAME_30)))
  const preview = createObsPreview({ request, batch, currentScene: () => current })
  const frames: Array<[string, boolean]> = []
  const times: number[] = []
  let watching = true
  const start = () => preview.run(() => watching, (packed, changed) => {
    const frame = unpackPreviewFrame(new Uint8Array(packed).buffer)
    frames.push([Buffer.from(frame?.jpeg ?? []).toString(), changed])
    times.push(frame?.time ?? NaN)
  })
  return {
    request, batch, frames, times, start,
    shots: () => request.mock.calls.filter(([type]) => type === 'GetSourceScreenshot'),
    leave: () => void (watching = false),
    come: () => void (watching = true),
    setScene: (next: string | null) => void (current = next),
    setPicture: (next: string) => void (picture = next),
  }
}

describe('obsPreview.run', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('chụp cảnh đang chọn (JPEG rộng 960) theo nhịp OBS, ~30 hình/giây, trả ảnh nhị phân', async () => {
    const t = setup()
    const done = t.start()
    await vi.advanceTimersByTimeAsync(1000)
    expect(t.frames.length).toBeGreaterThanOrEqual(28)
    expect(t.frames.length).toBeLessThanOrEqual(30)
    expect(t.frames[0]).toEqual(['a', true])
    expect(t.times[10] - t.times[9]).toBeCloseTo(FRAME_30, 0)
    expect(t.shots()[0][1]).toMatchObject({ sourceName: 'Camera 1', imageFormat: 'jpg', imageWidth: PREVIEW_WIDTH })
    t.leave()
    await vi.advanceTimersByTimeAsync(100)
    await done
  })

  it('cảnh đứng yên thì báo hình không đổi; đổi cảnh thì chụp cảnh mới', async () => {
    const t = setup()
    void t.start()
    await vi.advanceTimersByTimeAsync(100)
    expect(t.frames.slice(0, 2)).toEqual([['a', true], ['a', false]])
    t.setPicture('b')
    t.setScene('Camera 2')
    await vi.advanceTimersByTimeAsync(100)
    expect(t.frames.some(([picture, changed]) => picture === 'b' && changed)).toBe(true)
    expect(t.shots().at(-1)?.[1]).toMatchObject({ sourceName: 'Camera 2' })
    t.leave()
  })

  it('hết người xem thì thôi chụp; có người xem lại thì chụp tiếp; gọi 2 lần không chụp chồng', async () => {
    const t = setup()
    void t.start()
    void t.start()
    await vi.advanceTimersByTimeAsync(1000)
    expect(t.shots().length).toBeLessThanOrEqual(30)
    t.leave()
    await vi.advanceTimersByTimeAsync(100)
    const stopped = t.shots().length
    await vi.advanceTimersByTimeAsync(1000)
    expect(t.shots().length).toBe(stopped)
    t.come()
    void t.start()
    await vi.advanceTimersByTimeAsync(200)
    expect(t.shots().length).toBeGreaterThan(stopped)
    t.leave()
  })

  it('OBS tắt đúng lúc đang chụp (không bao giờ trả lời) hoặc báo lỗi → chờ rồi chụp lại được', async () => {
    const t = setup()
    t.batch.mockReturnValueOnce(new Promise(() => {}))
    void t.start()
    await vi.advanceTimersByTimeAsync(REPLY_TIMEOUT_MS)
    expect(t.frames).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(RETRY_MS + 200)
    expect(t.frames.length).toBeGreaterThan(0)
    t.leave()
  })

  it('OBS chưa sẵn sàng → không gọi OBS, sẵn sàng thì tự chụp', async () => {
    const t = setup(null)
    void t.start()
    await vi.advanceTimersByTimeAsync(3000)
    expect(t.request).not.toHaveBeenCalled()
    t.setScene('Camera 1')
    await vi.advanceTimersByTimeAsync(RETRY_MS + 200)
    expect(t.frames.length).toBeGreaterThan(0)
    t.leave()
  })
})
