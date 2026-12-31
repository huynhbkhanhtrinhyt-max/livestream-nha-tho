import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFreeshowPrep, QUIET_MS } from './freeshowPrep'

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})
const file = (name: string, stamp = '1') => ({ path: `C:\\${name}`, name, stamp })

/** `readMs`: đọc bài hát mất bao lâu. */
function setup({ broken = '', readMs = 0 } = {}) {
  const lists = { backgrounds: [file('a.mp4'), file('b.jpg')], audio: [file('c.mp3')] }
  const seen: string[] = []
  const prepare = vi.fn(async (_kind: string, { name }: { name: string }) => {
    if (name === broken) throw new Error('hỏng')
  })
  const prep = createFreeshowPrep({
    active: () => true,
    files: async (kind) => lists[kind],
    prepare,
    readShows: async (onRead) => {
      onRead(1, 2)
      if (readMs > 0) await new Promise((resolve) => setTimeout(resolve, readMs))
      onRead(2, 2)
    },
    onProgress: () => {
      const { shows, media, audio } = prep.getState()
      seen.push([shows, media, audio].map((part) => part?.percent ?? '-').join(' '))
    },
  })
  return { prep, prepare, lists, seen }
}

describe('phần trăm chuẩn bị FreeShow (Daniel yêu cầu 31/12)', () => {
  it('báo từng mục, xong hết thì trống', async () => {
    const { prep, seen } = setup({ readMs: QUIET_MS + 1 })
    const working = prep.refresh()
    await vi.advanceTimersByTimeAsync(QUIET_MS + 1)
    await working
    expect(seen).toEqual(['50 - -', '- - -', '- 0 0', '- 50 0', '- - 0', '- - -'])
    expect(prep.getState()).toEqual({ shows: null, media: null, audio: null })
  })

  it('làm xong nhanh thì không báo: dòng phần trăm loé lên sẽ đẩy bảng slide nhảy (lỗi 31/12)', async () => {
    const { prep, seen } = setup({ readMs: QUIET_MS - 1 })
    const working = prep.refresh()
    await vi.advanceTimersByTimeAsync(QUIET_MS * 3)
    await working
    expect(seen).toEqual([])
  })

  it('xong rồi thì chỉ làm file mới hoặc vừa sửa', async () => {
    const { prep, prepare, lists } = setup()
    await prep.refresh()
    prepare.mockClear()
    await prep.refresh()
    expect(prepare).not.toHaveBeenCalled()
    lists.backgrounds[1] = file('b.jpg', '2')
    await prep.refresh()
    expect(prepare).toHaveBeenCalledOnce()
  })

  it('file hỏng không làm vòng xoay quay mãi', async () => {
    const { prep } = setup({ broken: 'a.mp4' })
    await prep.refresh()
    expect(prep.getState().media).toBeNull()
  })
})
