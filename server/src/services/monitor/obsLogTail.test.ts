import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createObsLogTail, sortObsLines } from './obsLogTail'

const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })))

describe('obsLogTail', () => {
  it('tách lỗi hình camera khỏi các lỗi khác', () => {
    const text = [
      '12:21:03.363: error:   overread 8',
      '12:21:03.400: Video Capture Device: Error decoding video',
      "12:21:04.000: Output 'adv_stream': Number of lagged frames due to rendering lag/stalls: 5 (0.1%)",
      '12:21:05.000: \thardware decode: disabled',
      '12:21:06.000: Loaded scenes',
    ].join('\r\n')
    expect(sortObsLines(text)).toEqual({
      decodeErrors: 2,
      others: ["Output 'adv_stream': Number of lagged frames due to rendering lag/stalls: 5 (0.1%)"],
    })
  })

  it('bỏ qua phần cũ, đếm phần mới trong 1 phút, OBS mở file mới thì đọc từ đầu', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'obs-log-'))
    dirs.push(dir)
    let time = 0
    const tail = createObsLogTail(dir, () => time)
    expect(await tail.read()).toEqual([])
    const first = path.join(dir, '2026-12-24 12-00-00.txt')
    writeFileSync(first, '12:00:00.000: error:   overread 8\n')
    await tail.read()
    expect(tail.cameraErrorsPerMinute()).toBe(0)
    appendFileSync(first, '12:00:01.000: error:   overread 8\n'.repeat(30))
    await tail.read()
    expect(tail.cameraErrorsPerMinute()).toBe(30)
    time = 60_000
    expect(tail.cameraErrorsPerMinute()).toBe(0)
    writeFileSync(path.join(dir, '2026-12-24 13-00-00.txt'), '13:00:00.000: Failed to open camera\n')
    expect(await tail.read()).toEqual(['Failed to open camera'])
  })
})
