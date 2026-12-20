import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRestreamService, type ChildLike } from './restreamService'
import { maskStreamKeys } from './streamKey'

// Stream key GIẢ (có dấu chấm để lệnh quét bí mật trước khi push không báo nhầm).
const YT = 'rtmp://a.rtmp.youtube.com/live2/gia.khoa.yt'
const FB = 'rtmps://live-api-s.facebook.com:443/rtmp/gia.khoa.fb'

class FakeProc extends EventEmitter implements ChildLike {
  stderr = new EventEmitter()
  stdin = Object.assign(new EventEmitter(), {
    write: vi.fn((data: string) => {
      if (data === 'q') setTimeout(() => this.emit('exit', 0), 10)
    }),
  })
  kill = vi.fn(() => this.emit('exit', null))
}

let procs: Array<{ args: string[]; proc: FakeProc }>
let aacReady: boolean

function makeService(urls: Partial<Record<'facebook' | 'youtube', string>> = { youtube: YT, facebook: FB }) {
  return createRestreamService({
    getUrl: (target) => urls[target],
    source: 'rtsp://127.0.0.1:8554/live-aac',
    isAacReady: () => aacReady,
    spawnFn: (_cmd, args) => {
      const proc = new FakeProc()
      procs.push({ args, proc })
      return proc
    },
    now: () => Date.now(),
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  procs = []
  aacReady = true
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('restreamService', () => {
  it('chưa có stream key → 400; chưa có hình → 409', () => {
    const restream = makeService({ youtube: YT, facebook: '' })
    expect(() => restream.start('facebook')).toThrow('Chưa có stream key')
    aacReady = false
    expect(() => restream.start('youtube')).toThrow(/BẮT ĐẦU PHÁT/)
    expect(restream.status('facebook').configured).toBe(false)
  })

  it('chạy ffmpeg -c copy, sống quá 5 giây thì là "đang phát"', () => {
    const restream = makeService()
    expect(restream.start('youtube').state).toBe('starting')
    expect(procs[0].args).toEqual(['-hide_banner', '-loglevel', 'warning', '-rtsp_transport', 'tcp', '-i', 'rtsp://127.0.0.1:8554/live-aac', '-c', 'copy', '-f', 'flv', YT])
    vi.advanceTimersByTime(5000)
    expect(restream.status('youtube')).toMatchObject({ state: 'running', lastError: null })
  })

  it('rớt ngoài ý muốn → đang thử lại, 3 giây sau chạy lại; lỗi đã che stream key', () => {
    const restream = makeService()
    restream.start('youtube')
    vi.advanceTimersByTime(5000)
    procs[0].proc.stderr.emit('data', `Error opening output ${YT}: I/O error\n`)
    procs[0].proc.emit('exit', 1)
    const status = restream.status('youtube')
    expect(status.state).toBe('retrying')
    expect(status.lastError).toContain('live2/****')
    expect(status.lastError).not.toContain('gia.khoa.yt')
    vi.advanceTimersByTime(3000)
    expect(procs).toHaveLength(2)
    vi.advanceTimersByTime(5000)
    expect(restream.status('youtube').state).toBe('running')
  })

  it('dừng: gửi "q", không chạy lại', async () => {
    const restream = makeService()
    restream.start('facebook')
    const stopping = restream.stop('facebook')
    await vi.advanceTimersByTimeAsync(20)
    expect(await stopping).toMatchObject({ state: 'stopped' })
    expect(procs[0].proc.stdin.write).toHaveBeenCalledWith('q')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(procs).toHaveLength(1)
  })

  it('ffmpeg không chịu thoát trong 3 giây thì bị tắt hẳn', async () => {
    const restream = makeService()
    restream.start('youtube')
    procs[0].proc.stdin.write = vi.fn()
    const stopping = restream.stopAll()
    await vi.advanceTimersByTimeAsync(3000)
    await stopping
    expect(procs[0].proc.kill).toHaveBeenCalledOnce()
    expect(restream.status('youtube').state).toBe('stopped')
  })

  it('ffmpeg vừa chết lúc bấm dừng: ghi "q" bị EPIPE không làm sập server', async () => {
    const restream = makeService()
    restream.start('facebook')
    restream.start('youtube')
    const { proc: fb } = procs[0]
    // Như Node thật: ghi vào ống đã đóng thì stdin phát 'error' (EPIPE) ở lượt sau, rồi tiến trình báo thoát
    fb.stdin.write = vi.fn(() => {
      setTimeout(() => fb.stdin.emit('error', Object.assign(new Error('write EPIPE'), { code: 'EPIPE' })), 0)
      setTimeout(() => fb.emit('exit', 1), 5)
    })
    // Ống đã đóng hẳn: write ném lỗi ngay
    procs[1].proc.stdin.write = vi.fn(() => {
      throw new Error('write after end')
    })
    const stopping = restream.stopAll()
    await vi.advanceTimersByTimeAsync(3000)
    await stopping
    expect(restream.getAll()).toMatchObject({ facebook: { state: 'stopped' }, youtube: { state: 'stopped' } })
    expect(procs[1].proc.kill).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(procs).toHaveLength(2)
  })
})

describe('maskStreamKeys', () => {
  it('che key trong URL đã biết và mọi địa chỉ rtmp còn sót', () => {
    expect(maskStreamKeys(`push ${FB} failed`, [FB])).toBe('push rtmps://live-api-s.facebook.com:443/rtmp/**** failed')
    expect(maskStreamKeys('key gia.khoa.yt bị từ chối', [YT])).toBe('key **** bị từ chối')
    expect(maskStreamKeys('rtmp://x.example/app/abcdefgh', [])).toBe('rtmp://x.example/app/****')
  })
})
