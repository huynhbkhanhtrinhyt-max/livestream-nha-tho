import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LIVE_CHROME_SOURCE } from '../../../shared/protocol'
import { CHECK_MS, createLiveChromeWatch, START_CHECKS } from './liveChromeWatch'

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function setup({ inputs = ['Camera', LIVE_CHROME_SOURCE], obsDown = false, restoreFails = false } = {}) {
  const chrome = { running: false }
  const steps: string[] = []
  const request = vi.fn(async (type: string, data?: Record<string, unknown>) => {
    if (obsDown) throw new Error('OBS chưa sẵn sàng')
    if (type === 'GetInputList') return { inputs: inputs.map((inputName) => ({ inputName })) }
    steps.push(`${type}:${String(data?.inputName)}`)
    return {}
  })
  const restoreBefore = vi.fn(async (name: string) => {
    steps.push(`restore:${name}`)
    if (restoreFails) throw new Error('OBS bận')
  })
  const watch = createLiveChromeWatch({ isRunning: () => chrome.running, request, restoreBefore })
  const pass = (checks: number) => vi.advanceTimersByTimeAsync(checks * CHECK_MS)
  return { chrome, steps, request, watch, pass }
}

describe('liveChromeWatch', () => {
  it('đóng Chrome → chiếu lại nguồn trước rồi mới gỡ nguồn, chỉ 1 lần', async () => {
    const { chrome, steps, watch, pass } = setup()
    watch.start()
    chrome.running = true
    await pass(5)
    expect(steps).toEqual([])
    chrome.running = false
    await pass(10)
    expect(steps).toEqual([`restore:${LIVE_CHROME_SOURCE}`, `RemoveInput:${LIVE_CHROME_SOURCE}`])
  })

  it('Chrome mở chậm hoặc hụt 1 lần kiểm → không gỡ nhầm', async () => {
    const { chrome, steps, watch, pass } = setup()
    watch.start()
    await pass(5)
    chrome.running = true
    await pass(1)
    chrome.running = false
    await pass(1)
    chrome.running = true
    await pass(5)
    expect(steps).toEqual([])
  })

  it('Chrome không mở được → thôi theo dõi, không gỡ gì', async () => {
    const { chrome, steps, watch, pass } = setup()
    watch.start()
    await pass(START_CHECKS + 1)
    chrome.running = true
    await pass(2)
    chrome.running = false
    await pass(5)
    expect(steps).toEqual([])
  })

  it('đóng rồi mở lại → theo dõi lại từ đầu, đóng lần nữa vẫn gỡ', async () => {
    const { chrome, steps, watch, pass } = setup()
    for (let round = 0; round < 2; round++) {
      watch.start()
      chrome.running = true
      await pass(2)
      chrome.running = false
      await pass(3)
    }
    expect(steps.filter((step) => step.startsWith('RemoveInput'))).toHaveLength(2)
  })

  it('OBS không còn nguồn đó / OBS đã tắt → không làm gì, không ném lỗi', async () => {
    for (const options of [{ inputs: ['Camera'] }, { obsDown: true }]) {
      const { chrome, steps, watch, pass } = setup(options)
      watch.start()
      chrome.running = true
      await pass(1)
      chrome.running = false
      await pass(3)
      expect(steps).toEqual([])
    }
  })

  it('không chiếu lại được nguồn trước → vẫn gỡ nguồn Chrome', async () => {
    const { chrome, steps, watch, pass } = setup({ restoreFails: true })
    watch.start()
    chrome.running = true
    await pass(1)
    chrome.running = false
    await pass(3)
    expect(steps.at(-1)).toBe(`RemoveInput:${LIVE_CHROME_SOURCE}`)
  })
})
