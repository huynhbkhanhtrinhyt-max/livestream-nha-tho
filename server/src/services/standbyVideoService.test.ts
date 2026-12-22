import type { ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_STANDBY_LOOK } from '../../../shared/protocol'
import { parseDuration, parsePercent } from '../lib/standbyVideoArgs'
import { createStandbyService } from './standbyService'
import { createStandbyVideoService } from './standbyVideoService'

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1])
const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/** ffmpeg giả: test tự cho in chữ, thoát hay treo. */
class FakeProc extends EventEmitter {
  stdout = new EventEmitter()
  stderr = new EventEmitter()
  kill = vi.fn(() => void queueMicrotask(() => this.emit('close', null)))
}

function setup({ streaming = false, maxBytes = 100 } = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'video-cho-'))
  dirs.push(dir)
  const procs: FakeProc[] = []
  const savePoster = vi.fn()
  const service = createStandbyVideoService({
    dir,
    maxBytes,
    isStreaming: () => streaming,
    savePoster,
    onChange: () => {},
    now: () => 1000,
    spawnFn: (_command, args) => {
      const proc = new FakeProc()
      procs.push(proc)
      // ffmpeg thật tạo file kết quả (tham số cuối).
      writeFileSync(args[args.length - 1], JPEG)
      return proc as unknown as ChildProcess
    },
  })
  return { dir, service, procs, savePoster }
}
const video = (bytes = 10) => Readable.from([Buffer.alloc(bytes, 1)])

describe('standbyVideoArgs', () => {
  it('đọc thời lượng và phần trăm từ chữ ffmpeg in ra', () => {
    expect(parseDuration('  Duration: 00:01:02.50, start: 0.0')).toBe(62.5)
    expect(parseDuration('Duration: N/A')).toBeNull()
    expect(parsePercent('out_time_us=1000000\nout_time_us=5000000\n', 10)).toBe(50)
    expect(parsePercent('out_time_us=99000000\n', 10)).toBe(99)
    expect(parsePercent('out_time_us=1\n', 0)).toBeNull()
  })
})

describe('standbyVideoService', () => {
  it('nhận video → chuyển đổi có phần trăm → chụp ảnh nền → có địa chỉ, dọn file tạm', async () => {
    const { dir, service, procs, savePoster } = setup()
    await service.upload(video(), 10)
    expect(service.job().state).toBe('converting')
    expect(service.url()).toBeNull()
    procs[0].stderr.emit('data', 'Duration: 00:00:10.00,')
    procs[0].stdout.emit('data', 'out_time_us=4000000\n')
    expect(service.job().percent).toBe(40)
    procs[0].emit('close', 0)
    await vi.waitFor(() => expect(procs).toHaveLength(2))
    procs[1].emit('close', 0)
    await vi.waitFor(() => expect(service.url()).toBe('/api/standby-video?v=1000'))
    await vi.waitFor(() => expect(readdirSync(dir)).toEqual(['video-1000.mp4']))
    expect(savePoster).toHaveBeenCalledWith(JPEG)
    expect(service.job().state).toBe('idle')
  })

  it('đang phát sóng / quá lớn (biết trước hoặc trong lúc nhận) / rỗng → từ chối, không gọi ffmpeg, không để lại file', async () => {
    await expect(setup({ streaming: true }).service.upload(video(), 10)).rejects.toThrow(/Đang phát sóng/)
    const { dir, service, procs } = setup()
    await expect(service.upload(video(), 101)).rejects.toThrow(/quá lớn/)
    await expect(service.upload(video(101), null)).rejects.toThrow(/quá lớn/)
    await expect(service.upload(Readable.from([]), null)).rejects.toThrow(/Chưa nhận được video/)
    expect(procs).toHaveLength(0)
    expect(readdirSync(dir)).toEqual([])
  })

  it('đang chuyển thì không nhận thêm; ffmpeg báo lỗi → câu dễ hiểu, thử lại được', async () => {
    const { service, procs } = setup()
    await service.upload(video(), 10)
    await expect(service.upload(video(), 10)).rejects.toThrow(/Đang chuyển một video khác/)
    procs[0].emit('close', 1)
    await vi.waitFor(() => expect(service.job()).toMatchObject({ state: 'error', error: expect.stringContaining('không đọc được') }))
    await service.upload(video(), 10)
    expect(service.job().state).toBe('converting')
  })

  it('video quá 5 phút → dừng ffmpeg, báo quá dài', async () => {
    const { service, procs } = setup()
    await service.upload(video(), 10)
    procs[0].stderr.emit('data', 'Duration: 00:05:01.00,')
    expect(procs[0].kill).toHaveBeenCalled()
    await vi.waitFor(() => expect(service.job().error).toMatch(/quá dài/))
  })

  it('bỏ nền giữa lúc chuyển → dừng ffmpeg, không hiện lại video đó', async () => {
    const { dir, service, procs } = setup()
    await service.upload(video(), 10)
    service.clear()
    expect(procs[0].kill).toHaveBeenCalled()
    await vi.waitFor(() => expect(readdirSync(dir)).toEqual([]))
    expect(service.url()).toBeNull()
    expect(service.job().state).toBe('idle')
  })

  it('bật lại server: dùng lại video đã có, dọn file tạm sót', () => {
    const { dir } = setup()
    writeFileSync(path.join(dir, 'video-5.mp4'), 'x')
    writeFileSync(path.join(dir, 'tam-1.goc'), 'x')
    const again = createStandbyVideoService({ dir, isStreaming: () => false, savePoster: () => {}, onChange: () => {} })
    expect(again.url()).toBe('/api/standby-video?v=5')
    expect(readdirSync(dir)).toEqual(['video-5.mp4'])
  })
})

describe('standbyService', () => {
  function withVideo() {
    const { dir } = setup()
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, 'video-5.mp4'), 'x')
    const now = new Date(2026, 11, 24, 18).getTime()
    const look = { ...DEFAULT_STANDBY_LOOK, clock: 'countdown' as const, countdownTime: '19:00' }
    const service = createStandbyService({ dir, getLook: () => look, isStreaming: () => false, now: () => now })
    return { service, now }
  }

  it('đổi sang ảnh → bỏ video; logo không đụng tới nền', () => {
    const { service } = withVideo()
    service.logo.save(JPEG)
    expect(service.getState().video).not.toBeNull()
    expect(service.getState().logo).toMatch(/^\/api\/standby-logo\?v=/)
    service.background.save(JPEG)
    expect(service.getState()).toMatchObject({ video: null, image: expect.stringContaining('/api/standby-image') })
    service.background.remove()
    expect(service.getState()).toMatchObject({ video: null, image: null, logo: expect.any(String) })
  })

  it('đếm ngược: gửi thời điểm bắt đầu + giờ máy chính cho TV', () => {
    const { service, now } = withVideo()
    expect(service.getView()).toMatchObject({ serverNow: now, countdownTo: now + 3_600_000 })
  })
})
