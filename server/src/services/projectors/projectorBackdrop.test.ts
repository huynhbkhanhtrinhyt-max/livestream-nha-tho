import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MediaPlay, OverlayDisplay, StageView } from '../../../../shared/protocol'
import { createBackdropFeed, type IdlePicture } from './backdropFeed'
import type { StagePlan } from './localPicture'
import { backdropCommand, createProjectorBackdrop } from './projectorBackdrop'

const PHOTO: IdlePicture = { url: '/api/media-file/manh001?key=x', kind: 'image', loop: false, play: null }
const LYRICS: OverlayDisplay = { kind: 'lyrics', lines: ['Chúa yêu người'] }

function setup() {
  let enabled = true
  let slide: number | null = null
  let picture: IdlePicture | null = PHOTO
  let plan: StagePlan = { on: true, front: true, picture: true, display: null, mirror: false }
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
  const openMirror = vi.fn(async () => {})
  const feed = createBackdropFeed({ picture: () => picture, onChange, now: () => clock, key: 'khoa' })
  const backdrop = createProjectorBackdrop({ enabled: () => enabled, plan: () => plan, screenId: () => null, slideWindow: () => slide, feed, pageUrl: 'http://127.0.0.1/nen-may-chieu?key=khoa', onChange, spawnFn, openMirror })
  const seen: StageView[] = []
  return {
    backdrop, openMirror, feed, sent, end, spawnFn, seen,
    listen: () => feed.listen((view) => seen.push(view)),
    set: (next: { enabled?: boolean; slide?: number | null; picture?: IdlePicture | null; plan?: Partial<StagePlan> }) => {
      if (next.enabled !== undefined) enabled = next.enabled
      if (next.slide !== undefined) slide = next.slide
      if (next.picture !== undefined) picture = next.picture
      if (next.plan) plan = { ...plan, ...next.plan }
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

describe('cửa sổ máy chiếu của phần mềm', () => {
  it('chạy qua cmd (Node thoát thì script còn sống để đóng cửa sổ Edge), địa chỉ nằm trong ngoặc kép', () => {
    const command = backdropCommand('http://127.0.0.1/nen-may-chieu?key=abc')
    expect(command).toMatch(/^\/d \/s \/c "powershell\.exe .*nen-may-chieu\.ps1" .*"$/)
    expect(command).toContain('-Url "http://127.0.0.1/nen-may-chieu?key=abc"')
  })

  it('không dùng tới thì không mở cửa sổ nào; hết dùng thì đóng', () => {
    const { spawnFn, set, end, backdrop, answer } = setup()
    set({ enabled: false })
    expect(spawnFn).not.toHaveBeenCalled()
    set({ enabled: true })
    answer('showing')
    expect(backdrop.covers()).toBe(true)
    set({ enabled: false })
    expect(end).toHaveBeenCalledTimes(1)
    expect(backdrop.covers()).toBe(false)
  })

  it('nằm dưới thì ngay dưới cửa sổ slide; không có gì mới thì không gửi; ẩn thì trang nhận khung trống', () => {
    const { set, sent, seen, listen } = setup()
    listen()
    set({})
    set({})
    set({ slide: 77, plan: { front: false } })
    set({ slide: 88 })
    set({ slide: null, plan: { front: true } })
    expect(sent.map(({ front, under }) => [front, under])).toEqual([[true, 0], [false, 77], [false, 88], [true, 0]])
    set({ plan: { on: false } })
    expect(sent.at(-1)).toMatchObject({ on: false })
    expect(seen.at(-1)).toMatchObject({ pictureOn: false, display: null })
    expect(seen.at(-1)?.picture).not.toBeNull() // vẫn để trang nạp sẵn
  })

  it('có slide: chờ cửa sổ lui xong; vừa tắt slide thì không chờ (OBS phải ẩn ngay)', async () => {
    const { set, answer, backdrop } = setup()
    set({ slide: 77, plan: { front: false } })
    let done = false
    const waiting = backdrop.settled().then(() => void (done = true))
    await Promise.resolve()
    expect(done).toBe(false)
    answer('behind')
    await waiting
    set({ slide: null, plan: { front: true } })
    await backdrop.settled()
  })
})

describe('backdropFeed', () => {
  const video = (leftMs: number, state: MediaPlay['state'] = 'playing', loop = false): IdlePicture => ({ url: '/v', kind: 'video', loop, play: { state, leftMs, totalMs: 12_000 } })

  it('video tự chạy thì không báo lại; tua, tạm dừng, đổi file mới báo', () => {
    const { seen, listen, set, tick } = setup()
    set({ picture: video(12_000) })
    listen()
    tick(5_000)
    set({ picture: video(7_100) })
    const places = () => seen.map(({ picture }) => picture && [picture.atMs, picture.running])
    expect(places()).toEqual([[0, true]])
    set({ picture: video(1_000) })
    set({ picture: video(1_000, 'paused') })
    set({ picture: null })
    expect(places().slice(1)).toEqual([[11_000, true], [11_000, false], null])
  })

  it('ẩn rồi hiện lại: gửi đúng chỗ video đang tới', () => {
    const { seen, listen, set, tick } = setup()
    set({ picture: video(12_000), plan: { picture: false } })
    listen()
    tick(4_000)
    set({ picture: video(8_000), plan: { picture: true } })
    expect(seen.at(-1)).toMatchObject({ pictureOn: true, picture: { atMs: 4_000 } })
  })

  it('đổi lời thì báo, video phía dưới giữ nguyên chỗ đang chạy', () => {
    const { seen, listen, set, tick } = setup()
    set({ picture: video(12_000) })
    listen()
    tick(3_000)
    set({ picture: video(9_000), plan: { display: LYRICS } })
    expect(seen.at(-1)).toMatchObject({ display: LYRICS, picture: { atMs: 0, running: true } })
    set({ picture: video(9_000) })
    expect(seen).toHaveLength(2)
  })

  it('video lặp: chạy hết vòng quay lại đầu không bị coi là vừa tua', () => {
    const { seen, listen, set, tick } = setup()
    set({ picture: video(12_000, 'playing', true) })
    listen()
    tick(25_000)
    set({ picture: video(11_000, 'playing', true) })
    expect(seen).toHaveLength(1)
  })

  it('máy không chiếu được file: coi như chưa chọn; chọn file khác thì lại có', () => {
    const { feed, set } = setup()
    feed.reportBroken(PHOTO.url)
    expect(feed.hasPicture()).toBe(false)
    set({ picture: { ...PHOTO, url: '/khac' } })
    expect(feed.hasPicture()).toBe(true)
  })
})
