import { describe, expect, it, vi } from 'vitest'
import { createPowerDetail, summarize, type MeterProcess } from './powerDetail'
import { createPowerWatch, ratePower } from './powerWatch'

const GB = 1024 ** 3

describe('sức máy chính (Daniel yêu cầu 1/1/2027)', () => {
  it('xếp mức theo CPU và RAM còn trống', () => {
    expect([ratePower(30, 8), ratePower(80, 8), ratePower(95, 8), ratePower(30, 1), ratePower(30, 0.5)]).toEqual(['ok', 'busy', 'heavy', 'busy', 'heavy'])
  })

  it('nặng liên tục 15 giây mới báo', () => {
    let idle = 0
    let user = 0
    const watch = createPowerWatch({ cpus: () => [{ times: { idle, user } }], free: () => 8 * GB, total: () => 16 * GB })
    watch.sample()
    for (const level of ['ok', 'ok', 'heavy']) {
      user += 96
      idle += 4
      watch.sample()
      expect(watch.get().level).toBe(level)
    }
    expect(watch.get()).toMatchObject({ cpu: 96, ramUsedGb: 8, ramGb: 16 })
  })

  it('gộp theo phần mềm, tên dễ hiểu, lấy 4 cái nặng nhất', () => {
    const app = (name: string, cpu: number, ram = 100) => ({ name, cpu, ram })
    const { gpu, apps } = summarize({ gpu: 100.4, apps: [app('chrome', 10), app('chrome', 12.34), app('obs64', 9), app('node', 1), app('ffmpeg', 2), app('dwm', 2.5), app('Zalo', 0.5)] })
    expect(gpu).toBe(100)
    expect(apps).toEqual([{ name: 'Chrome', cpu: 22.3, ramMb: 200 }, { name: 'OBS', cpu: 9, ramMb: 100 }, { name: 'Live Nhà Thờ', cpu: 3, ramMb: 200 }, { name: 'Windows', cpu: 2.5, ramMb: 100 }])
  })

  it('chỉ đo khi có người xem: không ai hỏi nữa thì tự tắt', async () => {
    vi.useFakeTimers()
    let feed: (chunk: string) => void = () => {}
    const meter = { stdout: { setEncoding: vi.fn(), on: (_event: 'data', listener: (chunk: string) => void) => void (feed = listener) }, on: vi.fn(), kill: vi.fn() } satisfies MeterProcess
    const spawn = vi.fn(() => meter)
    const detail = createPowerDetail(spawn)
    const first = detail.get()
    feed('{"gpu":null,"apps":[]}\n')
    expect(await first).toEqual({ gpu: null, apps: [] })
    await detail.get()
    expect(spawn).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(13_000)
    expect(meter.kill).toHaveBeenCalledOnce()
    vi.useRealTimers()
  })
})
