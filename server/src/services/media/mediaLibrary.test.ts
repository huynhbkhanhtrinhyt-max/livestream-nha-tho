import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanName, createMediaLibrary, DROP_AGAIN_MS, uniqueName, type StoredMedia } from './mediaLibrary'

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Array(20).fill(1)])
let dir: string

function setup(patch: Partial<Parameters<typeof createMediaLibrary>[0]> = {}) {
  let saved: StoredMedia[] = []
  const probe = vi.fn(async () => ({ hasPicture: true, seconds: 12, rotation: 90, codec: 'h264', width: 1920, height: 1080, hdr: false }))
  const library = createMediaLibrary({ dir, initial: [], save: (items) => void (saved = items), probe, freeBytes: async () => 100 * 1024 ** 3, ...patch })
  return { library, probe, saved: () => saved }
}
const body = (data: Buffer | string) => Readable.from([Buffer.from(data)])

beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'live-media-'))
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('mediaLibrary', () => {
  it('tên file: bỏ đường dẫn, bỏ "_" ở đầu (nguồn tên "_" bị ẩn), rút ngắn mà giữ đuôi; trùng tên thì đánh số', () => {
    expect(cleanName('C:\\Phim\\_Mở đầu.mp4')).toBe('Mở đầu.mp4')
    expect(cleanName(`${'a'.repeat(90)}.mp4`)).toHaveLength(60)
    expect(cleanName(`${'a'.repeat(90)}.mp4`)).toMatch(/\.mp4$/)
    expect(cleanName('__')).toBe('Không tên')
    const taken = ['a.mp4', 'a (2).mp4']
    expect(uniqueName('a.mp4', (name) => taken.includes(name))).toBe('a (3).mp4')
  })

  it('xoá lúc file còn đang mở (Windows không cho xoá): không báo lỗi cho người bấm, thử lại sau; vẫn không được mới ghi nhật ký', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { library } = setup()
    const image = await library.add(body(JPG), 'a.jpg', JPG.length)
    // Giả làm file không xoá được: đổi thành thư mục cùng tên.
    rmSync(path.join(dir, image.file))
    mkdirSync(path.join(dir, image.file))
    vi.useFakeTimers()
    library.remove(image.id)
    expect(library.list()).toEqual([])
    vi.advanceTimersByTime(DROP_AGAIN_MS[0])
    expect(warn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(DROP_AGAIN_MS[1])
    expect(warn).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it('nhận ảnh theo nội dung và video qua ffmpeg; lưu lại danh sách, bật lại server vẫn còn', async () => {
    const { library, probe, saved } = setup()
    const image = await library.add(body(JPG), 'Thông báo.png', JPG.length)
    expect(image).toMatchObject({ kind: 'image', name: 'Thông báo.png', seconds: null, file: `${image.id}.jpg` })
    expect(probe).not.toHaveBeenCalled()
    const video = await library.add(body('video'), 'Thông báo.png', null)
    expect(video).toMatchObject({ kind: 'video', name: 'Thông báo (2).png', seconds: 12, rotation: 90, loop: true }) // video mới thêm tự lặp (29/12)
    expect(image.loop).toBe(false)
    expect(readdirSync(dir).sort()).toEqual([image.file, video.file].sort())
    rmSync(path.join(dir, image.file))
    expect(setup({ initial: saved() }).library.list().map((item) => item.id)).toEqual([video.id])
  })

  it('file không có hình, file trống, ảnh HEIC, ổ đĩa đầy: báo dễ hiểu và không để lại file tạm', async () => {
    const noPicture = setup({ probe: async () => ({ hasPicture: false, seconds: null, rotation: 0, codec: 'h264', width: 1920, height: 1080, hdr: false }) }).library
    await expect(noPicture.add(body('nhạc'), 'a.mp3', null)).rejects.toThrow(/không đọc được/)
    await expect(noPicture.add(body(''), 'a.mp4', null)).rejects.toThrow(/trống/)
    await expect(noPicture.add(body('heic'), 'IMG_1.HEIC', null)).rejects.toThrow(/iPhone/)
    await expect(setup({ freeBytes: async () => 1024 ** 3 }).library.add(body(JPG), 'a.jpg', 10)).rejects.toThrow(/sắp đầy/)
    expect(readdirSync(dir)).toEqual([])
  })

  it('đang gửi dở mà máy tắt: lần bật sau dọn file tạm; xoá thì xoá luôn file', async () => {
    writeFileSync(path.join(dir, 'tam-m123'), 'dở')
    const { library } = setup()
    expect(readdirSync(dir)).toEqual([])
    const item = await library.add(body(JPG), 'a.jpg', null)
    library.remove(item.id)
    expect(readdirSync(dir)).toEqual([])
    expect(() => library.get(item.id)).toThrow(/Không còn/)
  })
})
