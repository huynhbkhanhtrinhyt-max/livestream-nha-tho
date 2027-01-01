import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FolderFile } from '../lib/folderFiles'
import { createDeckPrep } from './deckPrep'
import { createPowerpointDeck } from './powerpointDeck'
import { createSlideCache } from './slideCache'

const file = (name: string, stamp = '1'): FolderFile => ({ path: `C:\\Le\\${name}.pptx`, name, stamp })
let dir = ''
beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'live-slide-'))
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

function setup(list = [file('1. Bài A'), file('2. Bài B')]) {
  let playing: string | null = null
  let locked = false
  const ask = vi.fn(async ({ do: what, id }: { do: string; id: string }): Promise<unknown> => {
    if (id.includes('hỏng')) throw new Error('không mở được')
    return what === 'deck' ? { total: 2 } : what === 'picture' ? { picture: 'QUJD' } : { done: !locked }
  })
  const files = vi.fn(async () => list)
  const cache = createSlideCache(dir)
  const deck = createPowerpointDeck({ ask, files, cache, playing: () => playing })
  const asked = (what: string) => ask.mock.calls.filter(([request]) => request.do === what)
  return { setLocked: (next: boolean) => void (locked = next), deck, ask, asked, files, cache, setList: (next: FolderFile[]) => void (list = next), setPlaying: (next: string | null) => void (playing = next) }
}

describe('bảng slide PowerPoint lấy từ thư mục (Daniel chốt 29/12)', () => {
  it('mặc định bài đầu trong thư mục; đang chiếu bài nào thì mở bài đó; xem bài nào thì lần sau vẫn ở bài đó', async () => {
    const { deck, setPlaying } = setup()
    expect(await deck.load('', false)).toMatchObject({ title: '1. Bài A', shows: [{ name: '1. Bài A' }, { name: '2. Bài B' }], slides: [{ text: '' }, { text: '' }] })
    await deck.load('C:\\Le\\2. Bài B.pptx', false)
    expect((await deck.load('', false)).title).toBe('2. Bài B')
    setPlaying('c:\\le\\1. bài a.pptx')
    expect((await deck.load('', false)).title).toBe('1. Bài A')
  })

  it('ảnh chụp 1 lần rồi giữ trên đĩa, bật lại phần mềm vẫn còn; sửa file thì chụp lại', async () => {
    const first = setup()
    expect(await first.deck.picture('C:\\Le\\1. Bài A.pptx', 1)).toBe('data:image/jpeg;base64,QUJD')
    await first.deck.picture('C:\\Le\\1. Bài A.pptx', 1)
    expect(first.asked('picture')).toHaveLength(1)
    const again = setup()
    await again.deck.picture('C:\\Le\\1. Bài A.pptx', 1)
    expect(again.asked('picture')).toHaveLength(0)
    again.setList([file('1. Bài A', '2')])
    await again.deck.picture('C:\\Le\\1. Bài A.pptx', 1)
    expect(again.asked('picture')).toEqual([[{ do: 'picture', id: 'C:\\Le\\1. Bài A.pptx', stamp: '2', index: 1 }]])
  })

  it('chỉ mở file có trong danh sách; thư mục trống thì không có bài nào', async () => {
    const { deck, ask, setList } = setup()
    await expect(deck.show('C:\\Windows\\la.pptx', 1)).rejects.toThrow(/Không thấy file/)
    expect(ask).not.toHaveBeenCalled()
    await deck.show('C:\\Le\\2. Bài B.pptx', 3)
    expect(ask).toHaveBeenLastCalledWith({ do: 'show', id: 'C:\\Le\\2. Bài B.pptx', stamp: '1', index: 3 })
    setList([])
    expect(await deck.load('', false)).toMatchObject({ showId: null, slides: [] })
  })
})

describe('chuẩn bị sẵn lúc rảnh', () => {
  const prep = (s: ReturnType<typeof setup>, busy: () => boolean, { onChange = vi.fn(), free = 8, covered = false, active = (): boolean => true, onProgress = vi.fn(), light = (): boolean => false, oneScreen = (): boolean => false, preparePages = async (_file: FolderFile): Promise<boolean | null> => true, release = async (): Promise<void> => {} } = {}) =>
    ({ onChange, onProgress, run: createDeckPrep({ active, light, oneScreen, preparePages, release, busy, files: s.files, deck: s.deck, covered: () => covered, shows: async () => [], sweep: async () => {}, onChange, onProgress, freeBytes: () => free * 1024 ** 3 }) })

  it('mở sẵn PowerPoint, chụp đủ ảnh cả thư mục; file hỏng thì bỏ qua, không thử lại hoài', async () => {
    const s = setup([file('hỏng'), file('1. Bài A')])
    const { run, onChange } = prep(s, () => false)
    await run.refresh()
    await run.refresh()
    expect(s.asked('warm')).toHaveLength(1)
    expect(s.asked('deck')).toHaveLength(2)
    expect(s.asked('picture')).toHaveLength(2)
    expect(onChange).toHaveBeenCalledTimes(1)
    s.setList([file('1. Bài A'), file('3. Bài mới')])
    await run.refresh()
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(s.asked('picture')).toHaveLength(4)
  })

  it('vừa bấm chiếu thì dừng ngay, chiếu xong mới làm tiếp', async () => {
    const s = setup()
    let busy = false
    const { run } = prep(s, () => busy || (s.asked('picture').length === 1 && (busy = true)))
    await run.refresh()
    expect(s.asked('picture')).toHaveLength(1)
    await run.refresh()
    expect(s.asked('picture')).toHaveLength(1)
  })

  it('mở sẵn mọi bài sau khi chụp ảnh xong, mỗi bài 1 lần; sửa file thì mở lại bản mới (Daniel chốt 29/12)', async () => {
    const s = setup([file('1. Bài A'), file('2. Bài B')])
    const { run } = prep(s, () => false, { covered: true })
    await run.refresh()
    await run.refresh()
    expect(s.asked('ready').map(([request]) => request)).toMatchObject([{ id: 'C:\\Le\\1. Bài A.pptx', index: 1 }, { id: 'C:\\Le\\2. Bài B.pptx', index: 1 }])
    s.setList([{ ...file('1. Bài A'), stamp: '2' }, file('2. Bài B')])
    await run.refresh()
    expect(s.asked('ready')).toHaveLength(3)
  })

  it('máy còn ít RAM thì không mở sẵn, vòng xoay cũng không quay mãi', async () => {
    const s = setup([file('1. Bài A')])
    const { run } = prep(s, () => false, { free: 1 })
    await run.refresh()
    expect(s.asked('ready')).toHaveLength(0)
    expect(run.getState()).toBeNull()
  })

  it('báo phần trăm tăng dần, xong hết thì thôi (Daniel yêu cầu 30/12)', async () => {
    const s = setup()
    const seen: Array<number | undefined> = []
    const { run, onProgress } = prep(s, () => false)
    onProgress.mockImplementation(() => void seen.push(run.getState()?.percent))
    await run.refresh()
    expect(seen).toEqual([0, 12, 25, 50, 62, 75, undefined])
  })

  it('đang chiếu mà slide chưa đứng yên thì chờ, còn thiếu bài nào thì làm tiếp bài đó', async () => {
    const s = setup()
    const { run } = prep(s, () => false)
    s.setLocked(true)
    await run.refresh()
    expect(run.getState()).toMatchObject({ done: 0, total: 2, paused: true })
    s.setLocked(false)
    await run.refresh()
    expect(run.getState()).toBeNull()
  })

  it('đổi kiểu nhận slide giữa chừng: bài chưa mở không bị tính là đã xong', async () => {
    const s = setup()
    let active = true
    const { run } = prep(s, () => false, { active: () => active })
    s.ask.mockImplementation(async ({ do: what }) => {
      if (what === 'ready') {
        active = false
        throw new Error('đã đóng')
      }
      return what === 'deck' ? { total: 2 } : { picture: 'QUJD' }
    })
    await run.refresh()
    active = true
    expect(run.getState()).toMatchObject({ done: 0, total: 2 })
  })

  it('bài đang xem trong bảng thì chuẩn bị trước', async () => {
    const s = setup()
    await s.deck.load('C:\\Le\\2. Bài B.pptx', false)
    await prep(s, () => false).run.refresh()
    expect(s.asked('ready').map(([request]) => request.id)).toEqual(['C:\\Le\\2. Bài B.pptx', 'C:\\Le\\1. Bài A.pptx'])
  })

  it('bấm chiếu bài chưa mở sẵn: đọc file trước rồi mới đổi; bài đã sẵn thì đổi ngay', async () => {
    const s = setup()
    await s.deck.show('C:\\Le\\2. Bài B.pptx', 1)
    await s.deck.show('C:\\Le\\2. Bài B.pptx', 2)
    expect(s.ask.mock.calls.map(([request]) => request.do)).toEqual(['deck', 'show', 'show'])
    let during = false // mở sẵn bài khác phải nhường
    s.ask.mockImplementationOnce(async () => ((during = s.deck.showing()), {}))
    await s.deck.show('C:\\Le\\1. Bài A.pptx', 1)
    expect(during).toBe(true)
    expect(s.deck.showing()).toBe(false)
  })

  it('kiểu Nhẹ máy: chụp ảnh để chiếu thay vì mở sẵn bài, xong hết thì đóng PowerPoint; game thì khỏi chụp (1/1/2027)', async () => {
    const s = setup()
    const light = { preparePages: vi.fn(async (f: FolderFile) => (f.name === '2. Bài B' ? null : true) as boolean | null), release: vi.fn(async () => {}) }
    const again = prep(s, () => false, { light: () => true, ...light })
    await again.run.refresh()
    expect(light.preparePages).toHaveBeenCalledTimes(2)
    expect(s.asked('ready')).toHaveLength(0)
    expect(s.asked('warm')).toHaveLength(0)
    expect(light.release).toHaveBeenCalledOnce()
    await again.run.refresh()
    expect(light.release).toHaveBeenCalledOnce()
    expect(again.run.getState()).toBeNull()
  })

  it('máy 1 màn hình: đủ ảnh là xong, đang chiếu cũng không đứng ở 50% (Daniel gặp 1/1/2027)', async () => {
    const s = setup()
    await prep(s, () => false).run.refresh() // ảnh có sẵn từ trước
    s.ask.mockClear()
    const { run } = prep(s, () => true, { oneScreen: () => true })
    await run.refresh()
    expect(run.getState()).toBeNull()
    expect(s.ask).not.toHaveBeenCalled()
  })

  it('máy 1 màn hình còn thiếu ảnh mà đang chiếu: chờ, dừng chiếu thì chụp nốt', async () => {
    const s = setup()
    let busy = true
    const { run } = prep(s, () => busy, { oneScreen: () => true })
    await run.refresh()
    expect(run.getState()).toMatchObject({ done: 0, paused: true })
    busy = false
    await run.refresh()
    expect(run.getState()).toBeNull()
    expect(s.asked('ready')).toHaveLength(0)
  })

  it('đổi qua lại 2 kiểu: lần nào về Nhẹ máy cũng đóng PowerPoint, về Đủ hiệu ứng thì mở sẵn lại; cắm máy chiếu vào cũng mở sẵn lại (1/1/2027)', async () => {
    const s = setup()
    let light = false
    let oneScreen = true
    const release = vi.fn(async () => {})
    const { run } = prep(s, () => false, { light: () => light, oneScreen: () => oneScreen, release })
    await run.refresh()
    oneScreen = false
    await run.refresh()
    expect(s.asked('ready')).toHaveLength(2)
    for (const times of [1, 2]) {
      light = true
      await run.refresh()
      await run.refresh()
      expect(release).toHaveBeenCalledTimes(times)
      light = false
      await run.refresh()
      expect(s.asked('ready')).toHaveLength(2 + 2 * times)
    }
  })
})
