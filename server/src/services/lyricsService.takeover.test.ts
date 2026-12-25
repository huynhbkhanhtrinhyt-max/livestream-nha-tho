import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BOOT_GRACE_MS, createLyricsService } from './lyricsService'
import { FREESHOW_OFFLINE_HOLD_MS } from './projectors/projectorRegistry'
import { createProjectorStore, EMPTY_PROJECTORS } from './projectors/projectorStore'

const LAPTOP = '192.168.1.23'
const SAVED = `freeshow:${LAPTOP}`
const MAIN = 'freeshow:127.0.0.1'
const slide = (text: string, index: number) => ({
  text,
  index,
  total: 12,
  showName: 'Chúa đến',
  category: 'song',
  group: 'verse',
  isFirst: false,
  hasBackground: false,
  temp: false,
  mainLine: null,
  showing: index !== null,
})

/** Server vừa bật, lần trước đã chọn laptop FreeShow lên hình. */
function boot() {
  const lyrics = createLyricsService({ store: createProjectorStore({ initial: { ...EMPTY_PROJECTORS, activeId: SAVED } }) })
  lyrics.start()
  return lyrics
}

describe('lyricsService: máy trình chiếu nối / mất nối', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('vừa bật server: máy khác nối trước không chiếm chỗ máy đã chọn; máy đã chọn nối lại thì vẫn lên hình', () => {
    const lyrics = boot()
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    expect(lyrics.getState().activeId).toBe(SAVED)
    lyrics.freeshowHost(LAPTOP, 'LAPTOP-LOI', 'online')
    vi.advanceTimersByTime(BOOT_GRACE_MS)
    expect(lyrics.getState().activeId).toBe(SAVED)
    lyrics.stop()
  })

  it('vừa bật server: hết giờ chờ mà máy đã chọn chưa nối, chỉ 1 máy đang nối thì đưa máy đó lên hình', () => {
    const lyrics = boot()
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    vi.advanceTimersByTime(BOOT_GRACE_MS - 1)
    expect(lyrics.getState().activeId).toBe(SAVED)
    vi.advanceTimersByTime(1)
    expect(lyrics.getState().activeId).toBe(MAIN)
    lyrics.stop()
  })

  it('máy lên hình đã tắt, máy khác nối vào (máy duy nhất đang nối) thì tự lên hình', () => {
    const lyrics = createLyricsService()
    lyrics.freeshowHost(LAPTOP, 'LAPTOP-LOI', 'online')
    expect(lyrics.getState().activeId).toBe(SAVED)
    lyrics.freeshowHost(LAPTOP, 'LAPTOP-LOI', 'offline')
    vi.advanceTimersByTime(FREESHOW_OFFLINE_HOLD_MS)
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    expect(lyrics.getState().activeId).toBe(MAIN)
  })

  it('FreeShow nối lại kịp (wifi chập chờn): lời trên live không tắt; quá hạn mới ẩn', () => {
    const lyrics = createLyricsService()
    lyrics.freeshowHost(LAPTOP, 'LAPTOP-LOI', 'online')
    lyrics.updateSettings(SAVED, { mode: 'lyrics' })
    lyrics.freeshowSlide(LAPTOP, slide('Chúa đến trần gian', 2))
    expect(lyrics.currentDisplay()).toMatchObject({ kind: 'lyrics' })
    lyrics.freeshowHost(LAPTOP, 'LAPTOP-LOI', 'offline')
    vi.advanceTimersByTime(FREESHOW_OFFLINE_HOLD_MS - 1)
    lyrics.freeshowHost(LAPTOP, 'LAPTOP-LOI', 'online')
    vi.advanceTimersByTime(FREESHOW_OFFLINE_HOLD_MS)
    expect(lyrics.currentDisplay()).toMatchObject({ kind: 'lyrics' })
    lyrics.freeshowHost(LAPTOP, 'LAPTOP-LOI', 'offline')
    vi.advanceTimersByTime(FREESHOW_OFFLINE_HOLD_MS)
    expect(lyrics.currentDisplay()).toBeNull()
  })
})
