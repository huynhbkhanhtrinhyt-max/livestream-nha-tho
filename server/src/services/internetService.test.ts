import { describe, expect, it } from 'vitest'
import { createInternetService } from './internetService'

function setup(reply: () => { status: number; delayMs: number } | Error) {
  let clock = 0
  const fetchFn = (async () => {
    const r = reply()
    if (r instanceof Error) throw r
    clock += r.delayMs
    return new Response(null, { status: r.status })
  }) as typeof fetch
  return createInternetService({ fetchFn, now: () => clock })
}

describe('internetService', () => {
  it('trả 204 nhanh → Tốt, chậm hơn 800ms → Chậm', async () => {
    let delayMs = 120
    const internet = setup(() => ({ status: 204, delayMs }))
    expect(internet.getState()).toBe('unknown')
    expect(await internet.check()).toBe('ok')
    delayMs = 1500
    expect(await internet.check()).toBe('slow')
  })

  it('lỗi 1 lần giữ trạng thái cũ, lỗi 2 lần liền → Mất, có lại → Tốt', async () => {
    let fail = false
    const internet = setup(() => (fail ? new Error('timeout') : { status: 204, delayMs: 50 }))
    await internet.check()
    fail = true
    expect(await internet.check()).toBe('ok')
    expect(await internet.check()).toBe('down')
    fail = false
    expect(await internet.check()).toBe('ok')
  })

  it('báo khi trạng thái đổi', async () => {
    const changes: string[] = []
    const internet = setup(() => ({ status: 204, delayMs: 10 }))
    internet.onChange((s) => changes.push(s))
    await internet.check()
    await internet.check()
    expect(changes).toEqual(['ok'])
  })
})
