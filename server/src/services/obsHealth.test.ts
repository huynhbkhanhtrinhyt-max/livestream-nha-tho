import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BAD_SAMPLES, GOOD_SAMPLES, createObsHealth } from './obsHealth'

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

/** OBS giả: mỗi lần đo thêm 60 khung, `encoder` / `render` = số khung bị bỏ trong 60 khung đó. */
function setup() {
  const total = { outputSkippedFrames: 0, outputTotalFrames: 0, renderSkippedFrames: 0, renderTotalFrames: 0 }
  const now = { encoder: 0, render: 0, streaming: true, broken: false }
  const request = vi.fn(async (type: string) => {
    if (now.broken) throw new Error('OBS không trả lời')
    if (type === 'GetVideoSettings') return { fpsNumerator: 30, fpsDenominator: 1 }
    total.outputTotalFrames += 60
    total.renderTotalFrames += 60
    total.outputSkippedFrames += now.encoder
    total.renderSkippedFrames += now.render
    return { ...total, activeFps: 30 }
  })
  const onChange = vi.fn()
  const heavyCameras = vi.fn(async () => [{ name: 'Camera USB', detail: '60 hình/giây' }])
  const health = createObsHealth({ request, isStreaming: () => now.streaming, heavyCameras, onChange })
  const run = async (times: number) => {
    for (let i = 0; i < times; i++) await health.sample()
  }
  return { health, now, total, run, onChange, request }
}

describe('obsHealth', () => {
  it('đang mượt, hoặc chỉ giật thoáng qua: không báo', async () => {
    const { health, now, run, onChange } = setup()
    await run(5)
    now.encoder = 20
    await run(BAD_SAMPLES - 1)
    now.encoder = 0
    await run(3)
    expect(health.getLag()).toBeNull()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('nén không kịp liên tục (OBS nhìn vẫn mượt): báo nguyên nhân + camera nặng; mượt lại một lúc mới thôi', async () => {
    const { health, now, run } = setup()
    await run(1)
    now.encoder = 15
    await run(BAD_SAMPLES)
    expect(health.getLag()).toEqual({ cause: 'encoder', droppedPercent: 25, heavyCameras: [{ name: 'Camera USB', detail: '60 hình/giây' }], obsFps: 30 })
    now.encoder = 0
    await run(GOOD_SAMPLES - 1)
    expect(health.getLag()).not.toBeNull()
    await run(1)
    expect(health.getLag()).toBeNull()
  })

  it('card màn hình vẽ không kịp: cause render', async () => {
    const { health, now, run } = setup()
    await run(1)
    now.render = 30
    await run(BAD_SAMPLES)
    expect(health.getLag()).toMatchObject({ cause: 'render', droppedPercent: 50 })
  })

  it('không phát thì không hỏi OBS; dừng phát thì hết báo; OBS đếm lại từ đầu không bị tính là giật', async () => {
    const { health, now, total, run, request } = setup()
    await run(1)
    now.encoder = 15
    await run(BAD_SAMPLES)
    now.streaming = false
    request.mockClear()
    await run(2)
    expect(request).not.toHaveBeenCalled()
    expect(health.getLag()).toBeNull()
    now.streaming = true
    now.encoder = 0
    await run(1)
    total.outputTotalFrames = total.outputSkippedFrames = 0
    await run(4)
    expect(health.getLag()).toBeNull()
  })

  it('hụt hình nhẹ 2 lần liền (hoặc nặng 1 lần) → thôi lấy hình thẳng từ OBS tới hết buổi phát; buổi sau thử lại', async () => {
    const { health, now, run } = setup()
    await run(1)
    now.render = 1
    await run(1)
    expect(health.isStrained()).toBe(false)
    now.render = 0
    await run(1)
    now.render = 1
    await run(2)
    expect(health.isStrained()).toBe(true)
    now.render = 0
    await run(GOOD_SAMPLES + 3)
    expect(health.isStrained()).toBe(true)
    now.streaming = false
    expect(health.isStrained()).toBe(false)
    await run(1)
    now.streaming = true
    await run(3)
    expect(health.isStrained()).toBe(false)
    now.encoder = 6
    await run(1)
    expect(health.isStrained()).toBe(true)
  })

  it('OBS không trả lời: không ném lỗi, đo lại từ đầu', async () => {
    const { health, now, run } = setup()
    await run(1)
    now.broken = true
    await run(3)
    now.broken = false
    await run(3)
    expect(health.getLag()).toBeNull()
  })
})
