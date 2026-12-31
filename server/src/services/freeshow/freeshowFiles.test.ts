import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFreeshowFiles, MUSIC_MS } from './freeshowFiles'
import { createAppPlayer, createOwnPlayer, type FreeshowPlayer } from './freeshowPlayer'

let dir = ''
beforeEach(() => void (dir = mkdtempSync(path.join(os.tmpdir(), 'live-fs-'))))
afterEach(() => {
  vi.useRealTimers()
  rmSync(dir, { recursive: true, force: true })
})
const file = (name: string, ext: string) => ({ path: `C:\\FS\\${name}.${ext}`, name, stamp: '1' })

function setup() {
  let playing: unknown = null
  const call = vi.fn(async (action: string): Promise<unknown> => (action === 'get_output' ? { background: { path: 'c:\\fs\\Nền.mp4' } } : action === 'get_playing_audio_data' ? playing : null))
  const lists = { backgrounds: [file('Nền', 'mp4'), file('Thông báo', 'jpg')], audio: [file('Nhạc chờ', 'mp3'), file('Nhạc kết', 'mp3')] }
  const probe = vi.fn(async () => ({ hasPicture: true, seconds: 20, rotation: 0, codec: 'h264', width: 1920, height: 1080, hdr: false }))
  const takePicture = vi.fn(async (_file: string, target: string) => writeFileSync(target, 'ABC'))
  const onChange = vi.fn()
  let player: FreeshowPlayer = createAppPlayer(call)
  const files = createFreeshowFiles({ player: () => player, files: async (kind) => ({ files: lists[kind] }), cacheDir: dir, onChange, probe, takePicture })
  const sent = () => call.mock.calls.filter(([action]) => !action.startsWith('get_'))
  return { files, lists, call, probe, takePicture, onChange, sent, setPlaying: (next: unknown) => void (playing = next), use: (next: FreeshowPlayer) => void (player = next) }
}

describe('ảnh / video nền và âm thanh của FreeShow (Daniel chốt 29/12)', () => {
  it('danh sách không lộ đường dẫn; biết file nào đang chiếu; dài bao lâu chỉ hỏi 1 lần', async () => {
    const { files, probe, lists } = setup()
    expect((await files.list()).media[0].seconds).toBeNull() // chưa biết thì để trống, không bắt danh sách phải chờ (31/12)
    for (const kind of ['backgrounds', 'audio'] as const) for (const entry of lists[kind]) await files.prepare(kind, entry)
    const { media, audio, playing } = await files.list()
    expect(media).toMatchObject([{ name: 'Nền', kind: 'video', seconds: 20 }, { name: 'Thông báo', kind: 'image', seconds: null }])
    expect(audio).toMatchObject([{ kind: 'audio' }, { kind: 'audio' }])
    expect(playing).toBe(media[0].id)
    expect(JSON.stringify(media)).not.toContain('C:')
    await files.list()
    expect(probe).toHaveBeenCalledTimes(3)
    files.stop()
  })

  it('ảnh nhỏ làm 1 lần rồi giữ lại', async () => {
    const { files, takePicture } = setup()
    const { media } = await files.list()
    expect(await files.picture(media[0].id)).toBe('data:image/jpeg;base64,QUJD')
    await files.picture(media[0].id)
    expect(takePicture).toHaveBeenCalledOnce()
    await expect(files.picture('0000000000000000')).rejects.toThrow(/Không thấy file/)
  })

  it('nhạc: phát, tạm dừng, phát tiếp, đổi bài thì tắt bài cũ; hết bài thì thanh nhạc tự ẩn', async () => {
    vi.useFakeTimers()
    const { files, sent, setPlaying, onChange } = setup()
    const [first, second] = (await files.list()).audio
    await files.playAudio(first.id)
    expect(files.music()).toEqual({ id: first.id, name: 'Nhạc chờ', paused: false })
    await files.control('pause')
    expect(files.music()?.paused).toBe(true)
    await files.control('resume')
    await files.playAudio(second.id)
    expect(sent().map(([action]) => action)).toEqual(['play_audio', 'pause_audio', 'play_audio', 'stop_audio', 'play_audio'])
    setPlaying({ id: 'C:\\FS\\Nhạc chờ.mp3', name: 'Nhạc chờ', paused: false }) // bài cũ đang nhỏ dần
    await vi.advanceTimersByTimeAsync(MUSIC_MS)
    expect(files.music()).toMatchObject({ id: second.id })
    setPlaying({ id: 'C:\\FS\\Nhạc kết.mp3', name: 'Nhạc kết', paused: false })
    await vi.advanceTimersByTimeAsync(MUSIC_MS)
    setPlaying(null)
    await vi.advanceTimersByTimeAsync(MUSIC_MS)
    expect(files.music()).not.toBeNull() // có lúc FreeShow trả trống giữa chừng: chưa tin ngay
    await vi.advanceTimersByTimeAsync(MUSIC_MS)
    expect(files.music()).toBeNull()
    expect(onChange).toHaveBeenCalled()
    await expect(files.control('stop')).rejects.toThrow(/đã hết/)
  })

  it('FreeShow đang tắt: phần mềm tự phát; FreeShow mở lên giữa chừng thì vẫn tắt đúng bài phần mềm đang phát', async () => {
    const { files, sent, use } = setup()
    const app = createAppPlayer(async () => null)
    const music = { playing: vi.fn(() => null), play: vi.fn(), pause: vi.fn(), resume: vi.fn(), stop: vi.fn(), close: vi.fn() }
    const show = { media: vi.fn(() => null), playMedia: vi.fn(), clearMedia: vi.fn() }
    use(createOwnPlayer(show, music))
    const { audio, media } = await files.list()
    await files.playMedia(media[0].id)
    expect(show.playMedia).toHaveBeenCalledWith({ path: 'C:\\FS\\Nền.mp4', kind: 'video', loop: true })
    await files.playAudio(audio[0].id)
    expect(music.play).toHaveBeenCalledWith('C:\\FS\\Nhạc chờ.mp3')
    use(app)
    await files.control('stop')
    expect(music.stop).toHaveBeenCalledOnce()
    expect(sent()).toEqual([])
    files.stop()
  })

  it('video trình duyệt không mở được thì chỉ cách làm', async () => {
    const own = createOwnPlayer({ media: () => null, playMedia: vi.fn(), clearMedia: vi.fn() }, { playing: () => null, play: vi.fn(), pause: vi.fn(), resume: vi.fn(), stop: vi.fn(), close: vi.fn() })
    await expect(own.playMedia('C:\\cu.wmv')).rejects.toThrow(/Mở FreeShow/)
  })
})
