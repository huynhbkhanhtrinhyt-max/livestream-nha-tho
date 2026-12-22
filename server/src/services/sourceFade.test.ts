import { describe, expect, it, vi } from 'vitest'
import type { ObsBatchRequest } from './obsClient'
import { createSourceFade, FADE_FILTER, fadeRequests, planFade } from './sourceFade'

const item = (sourceName: string, sceneItemIndex: number, sceneItemEnabled: boolean) => ({ sourceName, sceneItemIndex, sceneItemEnabled })

function setup(options: { batchFails?: boolean; filterFails?: boolean } = {}) {
  const log: string[] = []
  const request = vi.fn(async (type: string, data?: Record<string, unknown>) => {
    if (type === 'GetVideoSettings') return { fpsNumerator: 30, fpsDenominator: 1 }
    if (type === 'CreateSourceFilter' && options.filterFails) throw new Error('OBS từ chối')
    log.push(`${type} ${String(data?.sourceName)}`)
    return {}
  })
  const batch = vi.fn(async (_requests: ObsBatchRequest[]) => {
    log.push('mờ')
    if (options.batchFails) throw new Error('mất nối')
    return []
  })
  const run = (target: ReturnType<typeof item>, others: Array<ReturnType<typeof item>>) =>
    createSourceFade({ request, batch }).run(target, others, async () => void log.push('hiện'), async () => void log.push('ẩn'))
  return { run, batch, log }
}

describe('sourceFade', () => {
  it('nguồn cũ nằm trên thì nguồn cũ mờ đi; nguồn cũ nằm dưới thì nguồn mới hiện dần', () => {
    expect(planFade(item('Camera', 0, false), [item('Điện thoại', 1, true)])).toEqual([{ sourceName: 'Điện thoại', from: 1 }])
    expect(planFade(item('Điện thoại', 1, false), [item('Camera', 0, true)])).toEqual([{ sourceName: 'Điện thoại', from: 0 }])
    expect(planFade(item('Camera', 0, true), [item('Điện thoại', 1, false)])).toEqual([])
  })

  it('mỗi bước chờ 1 khung hình, bước cuối mờ hẳn', () => {
    const requests = fadeRequests([{ sourceName: 'A', from: 1 }], 9)
    expect(requests).toHaveLength(18)
    expect(requests.at(-2)?.requestData).toMatchObject({ sourceName: 'A', filterSettings: { opacity: 0 } })
    expect(requests.at(-1)).toEqual({ requestType: 'Sleep', requestData: { sleepFrames: 1 } })
  })

  it('đúng thứ tự: gắn bộ lọc → hiện nguồn mới → mờ → ẩn nguồn cũ → gỡ bộ lọc', async () => {
    const { run, log, batch } = setup()
    await run(item('Camera', 0, false), [item('Điện thoại', 1, true)])
    expect(log).toEqual([
      'RemoveSourceFilter Camera',
      'CreateSourceFilter Điện thoại',
      'hiện',
      'mờ',
      'ẩn',
      'RemoveSourceFilter Điện thoại',
    ])
    expect(batch.mock.calls[0][0][0].requestData).toMatchObject({ filterName: FADE_FILTER })
  })

  it('OBS lỗi: vẫn đổi nguồn (cắt ngay) và luôn gỡ bộ lọc', async () => {
    const broken = setup({ batchFails: true })
    await broken.run(item('Camera', 0, false), [item('Điện thoại', 1, true)])
    expect(broken.log.slice(-2)).toEqual(['ẩn', 'RemoveSourceFilter Điện thoại'])
    const refused = setup({ filterFails: true })
    await refused.run(item('Camera', 0, false), [item('Điện thoại', 1, true)])
    expect(refused.batch).not.toHaveBeenCalled()
    expect(refused.log).toContain('hiện')
    expect(refused.log).toContain('ẩn')
  })
})
