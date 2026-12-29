import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MediaPlay } from '../../../../shared/protocol'
import { createBackdropFeed, type IdlePicture } from './backdropFeed'
import { backdropCommand, createProjectorBackdrop } from './projectorBackdrop'

const PHOTO: IdlePicture = { url: '/api/media-file/manh001?key=x', kind: 'image', loop: false, play: null }

function setup() {
  let enabled = true
  let slide: number | null = null
  let picture: IdlePicture | null = PHOTO
  let clock = 0
  let reply: (chunk: string) => void = () => {}
  const sent: Array<Record<string, unknown>> = []
  const end = vi.fn()
  const spawnFn = vi.fn(() => ({
    stdin: { write: (line: string) => void sent.push(JSON.parse(line)), end, on: () => {} },
    stdout: { setEncoding: () => {}, on: (_event: 'data', listener: (chunk: string) => void) => void (reply = listener) },
    on: () => {},
  }))
  const onChange = vi.fn()
  const feed = createBackdropFeed({ picture: () => picture, onChange, now: () => clock, key: 'khoa' })
  const backdrop = createProjectorBackdrop({ enabled: () => enabled, screenId: () => null, slideWindow: () => slide, feed, pageUrl: 'http://127.0.0.1/nen-may-chieu?key=khoa', onChange, spawnFn })
  return {
    backdrop, feed, sent, end, spawnFn,
    set: (next: { enabled?: boolean; slide?: number | null; picture?: IdlePicture | null }) => {
      if (next.enabled !== undefined) enabled = next.enabled
      if (next.slide !== undefined) slide = next.slide
      if (next.picture !== undefined) picture = next.picture
      backdrop.update()
    },
    answer: (state: string) => reply(`${JSON.stringify({ n: sent.length, state })}\n`),
    tick: (ms: number) => void (clock += ms),
  }
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('projectorBackdrop', () => {
  it('chạy qua cmd (Node thoát thì script còn sống để đóng cửa sổ Edge), địa chỉ nằm trong ngoặc kép', () => {
    const command = backdropCommand('http://127.0.0.1/nen-may-chieu?key=abc')
    expect(command).toMatch(/^\/d \/s \/c "powershell\.exe .*nen-may-chieu\.ps1" .*"$/)
    expect(command).toContain('-Url "http://127.0.0.1/nen-may-chieu?key=abc"')
  })

  it('không bật thì không mở cửa sổ nào; tắt đi thì đóng', () => {
    const { spawnFn, set, end, backdrop, answer } = setup()
    set({ enabled: false })
    expect(spawnFn).not.toHaveBeenCalled()
    set({ enabled: true })
    answer('showing')
    expect(backdrop.getState()).toBe('showing')
    set({ enabled: false })
    expect(end).toHaveBeenCalledTimes(1)
    expect(backdrop.getState()).toBe('off')
  })

  it('đang chiếu slide thì nằm ngay dưới cửa sổ slide, tắt slide thì lên trên; không có gì mới thì không gửi', () => {
    const { set, sent } = setup()
    set({})
    set({})
    set({ slide: 77 })
    set({ slide: 88 })
    set({ slide: null })
    expect(sent.map(({ front, under }) => [front, under])).toEqual([[true, 0], [false, 77], [false, 88], [true, 0]])
    set({ picture: null })
    expect(sent.at(-1)).toMatchObject({ on: false })
  })

  it('có slide: chờ cửa sổ nền lui xong; vừa tắt slide thì không chờ (OBS phải ẩn ngay)', async () => {
    const { set, answer, backdrop } = setup()
    set({ slide: 77 })
    let done = false
    const waiting = backdrop.settled().then(() => void (done = true))
    await Promise.resolve()
    expect(done).toBe(false)
    answer('behind')
    await waiting
    set({ slide: null })
    await backdrop.settled()
  })

  it('máy không chiếu được file: ẩn cửa sổ và báo; chọn file khác thì hiện lại', () => {
    const { set, feed, sent, backdrop, answer } = setup()
    set({})
    answer('showing')
    feed.reportBroken(PHOTO.url)
    expect(backdrop.getState()).toBe('failed')
    set({})
    expect(sent.at(-1)).toMatchObject({ on: false })
    set({ picture: { ...PHOTO, url: '/api/media-file/mkhac01?key=x' } })
    expect(sent.at(-1)).toMatchObject({ on: true })
    answer('showing')
    expect(backdrop.getState()).toBe('showing')
  })
})

describe('backdropFeed', () => {
  const video = (leftMs: number, state: MediaPlay['state'] = 'playing', loop = false): IdlePicture => ({ url: '/v', kind: 'video', loop, play: { state, leftMs, totalMs: 12_000 } })

  it('video tự chạy thì không báo lại; tua, tạm dừng, đổi file mới báo', () => {
    const { feed, set, tick } = setup()
    const seen: unknown[] = []
    set({ picture: video(12_000) })
    feed.listen((view) => seen.push(view && [view.atMs, view.running]))
    tick(5_000)
    set({ picture: video(7_100) })
    expect(seen).toEqual([[0, true]])
    set({ picture: video(1_000) })
    set({ picture: video(1_000, 'paused') })
    set({ picture: null })
    expect(seen.slice(1)).toEqual([[11_000, true], [11_000, false], null])
  })

  it('video lặp: chạy hết vòng quay lại đầu không bị coi là vừa tua', () => {
    const { feed, set, tick } = setup()
    const listener = vi.fn()
    set({ picture: video(12_000, 'playing', true) })
    feed.listen(listener)
    tick(25_000)
    set({ picture: video(11_000, 'playing', true) })
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
