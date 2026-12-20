import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RecordFiles } from '../lib/recordFiles'
import type { ObsClient } from './obsClient'
import { ABANDON_MS, createRecordService } from './recordService'

const TEMP = path.resolve('/tam/ban-ghi-tam')
const SAVED = path.resolve('/video')

function setup(options: { folder?: string; streaming?: boolean; open?: boolean; others?: number } = {}) {
  let folder = options.folder ?? ''
  let time = 1_000_000
  const control = { open: options.open ?? true, others: options.others ?? 0 }
  const calls: Array<[string, unknown]> = []
  let outputPath = path.join(folder || TEMP, '2026-12-24 20-00-00.mkv')
  const request = vi.fn(async (type: string, data?: unknown) => {
    calls.push([type, data])
    if (type === 'StopRecord') return { outputPath }
    if (type === 'GetRecordStatus') return { outputActive: true, outputDuration: 60_000, outputBytes: 60 * 1_000_000 }
    return {}
  })
  const files: RecordFiles = {
    ensureDir: vi.fn(async () => {}),
    move: vi.fn(async (file: string, to: string) => path.join(to, path.basename(file))),
    remove: vi.fn(async () => {}),
    freeBytes: vi.fn(async () => 3_600_000_000),
  }
  const record = createRecordService({
    request,
    isStreaming: () => options.streaming ?? true,
    getFolder: () => folder,
    setFolder: (next) => void (folder = next),
    tempFolder: TEMP,
    files,
    isControlOpen: () => control.open,
    openControlCount: () => control.others,
    now: () => time,
  })
  return {
    record,
    files,
    calls,
    control,
    getFolder: () => folder,
    tick: (ms: number) => void (time += ms),
    setOutput: (file: string) => void (outputPath = file),
  }
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

describe('recordService', () => {
  it('chưa phát thì không cho ghi', async () => {
    const { record } = setup({ streaming: false })
    await expect(record.start('tok')).rejects.toThrow('BẮT ĐẦU PHÁT')
  })

  it('có nơi lưu trong Cài đặt: OBS ghi thẳng vào đó, dừng là đã lưu', async () => {
    const t = setup({ folder: SAVED })
    await t.record.start('tok')
    expect(t.calls[0]).toEqual(['SetRecordDirectory', { recordDirectory: SAVED }])
    expect(t.record.getState()).toMatchObject({ recording: true, toTemp: false })
    await t.record.stop()
    expect(t.record.getState()).toMatchObject({ recording: false, pending: null, lastSaved: { folder: SAVED } })
  })

  it('OBS báo đường dẫn gạch xuôi (C:/...): vẫn nhận ra thư mục tạm, hiện kiểu Windows', async () => {
    const t = setup()
    t.setOutput(path.join(TEMP, 'a.mp4').replaceAll('\\', '/'))
    await t.record.start('tok')
    await t.record.stop()
    expect(t.record.getState().pending?.fileName).toBe('a.mp4')
  })

  it('để trống nơi lưu: ghi tạm, dừng thì chờ chọn chỗ, lưu + nhớ thư mục', async () => {
    const t = setup()
    await t.record.start('tok')
    expect(t.record.getState().toTemp).toBe(true)
    t.tick(90_000)
    await t.record.stop()
    expect(t.record.getState().pending).toEqual({ fileName: '2026-12-24 20-00-00.mkv', durationMs: 90_000 })
    await t.record.save(SAVED, true)
    expect(t.files.move).toHaveBeenCalled()
    expect(t.record.getState()).toMatchObject({ pending: null, lastSaved: { folder: SAVED } })
    expect(t.getFolder()).toBe(SAVED)
  })

  it('"Để trong thư mục tạm" thì bản ghi ở lại thư mục tạm', async () => {
    const t = setup()
    await t.record.start('tok')
    await t.record.stop()
    t.record.keepTemp()
    expect(t.record.getState()).toMatchObject({ pending: null, lastSaved: { folder: TEMP } })
    await expect(t.record.save(SAVED, false)).rejects.toThrow('chờ lưu')
  })

  it('StopRecord và sự kiện OBS cùng báo 1 file: chỉ xử lý 1 lần', async () => {
    const t = setup({ folder: SAVED })
    const handlers = new Map<string, (data: unknown) => void>()
    t.record.attach({ on: (event, fn) => void handlers.set(event, fn) } as ObsClient)
    await t.record.start('tok')
    await t.record.stop()
    const first = t.record.getState().lastSaved
    t.tick(500)
    handlers.get('RecordStateChanged')?.({
      outputActive: false,
      outputState: 'OBS_WEBSOCKET_OUTPUT_STOPPED',
      outputPath: path.join(SAVED, '2026-12-24 20-00-00.mkv'),
    })
    expect(t.record.getState().lastSaved).toEqual(first)
  })

  it('trang bật ghi đóng quá 30 giây, không còn máy nào mở: dừng ghi + xoá bản ghi', async () => {
    const t = setup()
    await t.record.start('tok')
    t.control.open = false
    await t.record.check()
    t.tick(ABANDON_MS - 1)
    await t.record.check()
    expect(t.record.getState().recording).toBe(true)
    t.tick(1)
    await t.record.check()
    expect(t.files.remove).toHaveBeenCalledWith(path.join(TEMP, '2026-12-24 20-00-00.mkv'))
    expect(t.record.getState()).toMatchObject({ recording: false, discardedAt: expect.any(Number), pending: null })
  })

  it('tải lại trang (mở lại trong 30 giây) thì không mất bản ghi', async () => {
    const t = setup()
    await t.record.start('tok')
    t.control.open = false
    await t.record.check()
    t.tick(10_000)
    t.control.open = true
    await t.record.check()
    t.control.open = false
    t.tick(ABANDON_MS - 1)
    await t.record.check()
    expect(t.files.remove).not.toHaveBeenCalled()
  })

  it('máy điều khiển khác còn mở thì không xoá', async () => {
    const t = setup({ others: 1 })
    await t.record.start('tok')
    t.control.open = false
    await t.record.check()
    t.tick(ABANDON_MS)
    await t.record.check()
    expect(t.files.remove).not.toHaveBeenCalled()
    expect(t.record.getState().recording).toBe(true)
  })

  it('tính số phút còn ghi được theo tốc độ ghi thật', async () => {
    const t = setup()
    await t.record.start('tok')
    await t.record.check()
    // 3,6 GB trống ÷ 1 MB/giây = 3600 giây = 60 phút
    expect(t.record.getState().minutesLeft).toBe(60)
  })
})
