import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LocalScreen, LyricsSlide } from '../../../shared/protocol'
import { createLocalSlides, WATCH_MS } from './localSlides'
import type { ProjectorTop } from './localPowerpoint'
import { createLyricsService } from './lyricsService'
import { createProjectorStore } from './projectors/projectorStore'

const MAIN: LocalScreen = { id: 'm1', name: 'Màn hình máy (1920×1080)', primary: true }
const BEAMER: LocalScreen = { id: 'm2', name: 'EPSON (1920×1080)', primary: false }
const slide = (index: number | null, text = 'Đêm thánh vô cùng\nGiây phút tưng bừng'): LyricsSlide => ({ text: index ? text : '', index, total: index ? 5 : null, graphic: false })
const fsSlide = (index: number | null) => ({ text: 'Chúa đến', index, total: 3, showName: 'Chúa đến', category: 'song', group: 'verse', isFirst: false, hasBackground: false, temp: false, mainLine: null, showing: index !== null })

function setup(screens: LocalScreen[] = [MAIN, BEAMER]) {
  const store = createProjectorStore()
  store.setSource('local')
  store.updateLocal({ mode: 'full' })
  const lyrics = createLyricsService({
    store,
    getRoute: () => ({ source: store.source(), hdmiMode: store.local().mode }),
    getLocalFront: () => local.front(),
  })
  let tops: (next: ProjectorTop[] | null) => void = () => {}
  const reader = { start: vi.fn(), stop: vi.fn(), step: vi.fn() }
  const screen = { ensure: vi.fn(async () => {}), screens: vi.fn(async () => screens), use: vi.fn(async () => {}) }
  const pictures: boolean[] = []
  const stepFreeshow = vi.fn(async () => {})
  const onScreens = vi.fn(async () => {})
  const findFreeshow = vi.fn(async () => {})
  const local = createLocalSlides({
    store,
    screen,
    createReader: (events) => {
      tops = events.onTops
      return reader
    },
    getDevice: lyrics.localDevice,
    onSlide: lyrics.pushLocalSlide,
    onClosed: lyrics.closeLocal,
    onFront: lyrics.refreshDisplay,
    stepFreeshow,
    findFreeshow,
    obsReady: () => true,
    showPicture: async (visible) => void pictures.push(visible()),
    onScreens,
  })
  lyrics.onChange(local.slideChanged)
  const plan = () => local.plan({ width: 1920, height: 1080 })
  /** Cửa sổ trình chiếu trên cùng ở màn hình máy chiếu (m2). */
  const top = (app: ProjectorTop['app'] | null, screenId = 'M2') => tops(app ? [{ app, screen: screenId }] : [])
  return { top, store, lyrics, local, reader, screen, pictures, stepFreeshow, onScreens, findFreeshow, plan }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(() => vi.useRealTimers())

describe('localSlides (kiểu "Máy này")', () => {
  it('hình máy chiếu chỉ hiện khi đang trình chiếu; thoát trình chiếu hoặc đóng PowerPoint là ẩn ngay', async () => {
    const { lyrics, pictures, plan } = setup()
    await plan().screen?.prepare('_HDMI hình')
    expect(plan().screen?.visible()).toBe(false)
    lyrics.pushLocalSlide(slide(1))
    lyrics.pushLocalSlide(slide(2))
    expect(pictures).toEqual([true])
    lyrics.pushLocalSlide(slide(null))
    expect(pictures).toEqual([true, false])
    lyrics.pushLocalSlide(slide(3))
    lyrics.closeLocal()
    expect(pictures).toEqual([true, false, true, false])
  })

  it('lấy màn hình không phải màn hình chính; chọn tay thì theo lựa chọn, rút ra thì quay về màn hình còn lại', async () => {
    const third: LocalScreen = { id: 'm3', name: 'TV (1280×720)', primary: false }
    const { store, screen, local, plan } = setup([MAIN, BEAMER, third])
    await plan().screen?.prepare('_HDMI hình')
    expect(screen.use).toHaveBeenLastCalledWith('m2')
    store.updateLocal({ screenId: 'm3' })
    await plan().screen?.prepare('_HDMI hình')
    expect(screen.use).toHaveBeenLastCalledWith('m3')
    screen.screens.mockResolvedValue([MAIN, BEAMER])
    await plan().screen?.prepare('_HDMI hình')
    expect(local.getState().screenId).toBe('m2')
  })

  it('chỉ có 1 màn hình: không bao giờ lấy màn hình chính, nhắc Windows + P', async () => {
    const { lyrics, screen, local, pictures, plan } = setup([MAIN])
    await plan().screen?.prepare('_HDMI hình')
    lyrics.pushLocalSlide(slide(1))
    expect(screen.use).not.toHaveBeenCalled()
    expect(plan().screen?.visible()).toBe(false)
    expect(pictures).toEqual([])
    expect(local.getState().problem).toMatch(/Windows \+ P/)
  })

  it('Lời tự động: chữ lấy từ phần mềm trên máy chính, hình máy chiếu ẩn', async () => {
    const { store, lyrics, pictures, plan } = setup()
    store.updateLocal({ mode: 'lyrics' })
    await plan().screen?.prepare('_HDMI hình')
    lyrics.pushLocalSlide(slide(2))
    expect(lyrics.currentDisplay()?.kind).toBe('lyrics')
    expect(plan().picture).toBeNull()
    expect(pictures).toEqual([])
  })

  it('PowerPoint trên máy chính không chiếm chỗ máy đang chọn ở kiểu mạng', () => {
    const { store, lyrics } = setup()
    lyrics.pushLocalSlide(slide(1))
    expect(store.activeId()).toBeNull()
  })

  it('cả PowerPoint và FreeShow cùng mở: nút ◀ ▶ tới phần mềm đang chiếu', async () => {
    const { lyrics, local, reader, stepFreeshow } = setup()
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    lyrics.freeshowSlide('127.0.0.1', fsSlide(1))
    lyrics.pushLocalSlide(slide(null))
    await local.step('next')
    expect(stepFreeshow).toHaveBeenCalledWith('next')
    lyrics.pushLocalSlide(slide(1))
    await local.step('next')
    expect(reader.step).toHaveBeenCalledWith('next')
    expect(stepFreeshow).toHaveBeenCalledTimes(1)
  })

  it('tắt PowerPoint rồi chiếu FreeShow chỉ có video nền, không có chữ: live vẫn hiện (Daniel báo 25/12)', async () => {
    const { top, lyrics, local, pictures, plan } = setup()
    await plan().screen?.prepare('_HDMI hình')
    top('powerpoint')
    lyrics.pushLocalSlide(slide(1))
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    top(null)
    lyrics.closeLocal()
    expect(pictures).toEqual([true, false])
    lyrics.freeshowSlide('127.0.0.1', { ...fsSlide(null), text: '', showing: true })
    expect(plan().screen?.visible()).toBe(false)
    expect(local.getState().problem).toMatch(/Ctrl \+ O/)
    top('freeshow')
    expect(pictures).toEqual([true, false, true])
    expect(local.getState()).toMatchObject({ deviceId: 'freeshow:127.0.0.1', problem: null })
    // FreeShow xoá hết (máy chiếu đen): trả lại hình camera.
    lyrics.freeshowSlide('127.0.0.1', { ...fsSlide(null), text: '' })
    expect(pictures).toEqual([true, false, true, false])
  })

  it('chiếu cả hai: lấy cái đang nằm trên máy chiếu, cho hình, chữ và nút Trước / Sau', async () => {
    const { top, store, lyrics, local, reader, stepFreeshow, plan } = setup()
    store.updateLocal({ mode: 'lyrics' })
    await plan().screen?.prepare('_HDMI hình')
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    lyrics.freeshowSlide('127.0.0.1', { ...fsSlide(2), text: 'Lời ở FreeShow,\nđang hát.' })
    lyrics.pushLocalSlide(slide(2, 'Lời ở PowerPoint,\nđang hát.'))
    top('powerpoint')
    expect(lyrics.currentDisplay()).toEqual({ kind: 'lyrics', lines: ['Lời ở PowerPoint,', 'đang hát.'] })
    await local.step('next')
    expect(reader.step).toHaveBeenCalledTimes(1)
    top('freeshow')
    expect(lyrics.currentDisplay()).toEqual({ kind: 'lyrics', lines: ['Lời ở FreeShow,', 'đang hát.'] })
    await local.step('next')
    expect(stepFreeshow).toHaveBeenCalledTimes(1)
  })

  it('đang chiếu nhưng cửa sổ chiếu không nằm ở máy chiếu: không để lộ màn hình nền; mã màn hình lạ thì làm như trước', async () => {
    const { top, lyrics, local, plan } = setup()
    await plan().screen?.prepare('_HDMI hình')
    lyrics.pushLocalSlide(slide(1))
    top('powerpoint', 'm1')
    expect(plan().screen?.visible()).toBe(false)
    expect(local.getState().problem).toMatch(/Monitor/)
    top('powerpoint', 'mã lạ')
    expect(plan().screen?.visible()).toBe(true)
  })

  it('FreeShow khoá bằng mật khẩu mà cửa sổ chiếu đang mở: vẫn lấy hình', async () => {
    const { top, lyrics, plan } = setup()
    await plan().screen?.prepare('_HDMI hình')
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'locked')
    top('freeshow')
    expect(plan().screen?.visible()).toBe(true)
  })

  it('hết bài: Sau thì báo, Trước vẫn quay lại được; chưa mở phần mềm hoặc kiểu khác thì báo', async () => {
    const { store, lyrics, local, reader } = setup()
    await expect(local.step('next')).rejects.toThrow(/Chưa thấy PowerPoint/)
    lyrics.pushLocalSlide(slide(null))
    await expect(local.step('next')).rejects.toThrow(/F5/)
    await local.step('previous')
    expect(reader.step).toHaveBeenCalledWith('previous')
    store.setSource('network')
    await expect(local.step('previous')).rejects.toThrow(/Máy này/)
  })

  it('chọn kiểu khác thì thôi đọc PowerPoint; đang chọn thì để ý cắm / rút máy chiếu và FreeShow vừa mở', async () => {
    const { store, local, reader, screen, onScreens, findFreeshow } = setup([MAIN])
    local.sync()
    expect(reader.start).toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(WATCH_MS)
    expect(findFreeshow).toHaveBeenCalledTimes(1)
    expect(onScreens).toHaveBeenCalledTimes(1)
    screen.screens.mockRejectedValue(new Error('nguồn bị xoá'))
    await vi.advanceTimersByTimeAsync(WATCH_MS)
    expect(onScreens).toHaveBeenCalledTimes(2)
    store.setSource('hdmi')
    local.sync()
    expect(reader.stop).toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(WATCH_MS * 3)
    expect(findFreeshow).toHaveBeenCalledTimes(2)
  })
})
