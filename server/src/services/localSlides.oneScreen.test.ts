import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BEAMER, fsSlide, MAIN, setup, slide } from './localSlides.testkit'
import { SCREEN_INPUT } from './obsScreen'
import { WINDOW_INPUT } from './obsWindow'

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(() => vi.useRealTimers())

describe('localSlides, máy 1 màn hình (Daniel chốt 26/12)', () => {
  it('chỉ có 1 màn hình (hoặc Nhân bản): quay thẳng cửa sổ đang chiếu, không bao giờ quay màn hình chính (Daniel chốt 26/12)', async () => {
    const { top, lyrics, screen, window, reader, local, pictures, plan } = setup([MAIN])
    await plan().screen?.prepare('_HDMI hình')
    expect(window.ensure).toHaveBeenCalledWith('_HDMI hình')
    expect(plan().screen?.inputName()).toBe(WINDOW_INPUT)
    expect(reader.hold).toHaveBeenLastCalledWith(true)
    top('powerpoint', 'M1')
    expect(window.use).toHaveBeenLastCalledWith('powerpoint:lop:powerpoint.exe')
    lyrics.pushLocalSlide(slide(1))
    expect(pictures).toEqual([true])
    expect(screen.use).not.toHaveBeenCalled()
    expect(local.getState().problem).toBeNull()
    lyrics.pushLocalSlide(slide(null))
    expect(pictures).toEqual([true, false])
  })

  it('1 màn hình: thoát rồi chiếu lại (cùng tiêu đề, cửa sổ mới) thì báo OBS tìm lại ngay; không đổi thì không báo', async () => {
    const { top, lyrics, window, plan } = setup([MAIN])
    await plan().screen?.prepare('_HDMI hình')
    lyrics.pushLocalSlide(slide(1))
    top('powerpoint', 'M1', 7)
    top('powerpoint', 'M1', 7)
    expect(window.use).toHaveBeenCalledTimes(1)
    top(null)
    top('powerpoint', 'M1', 8)
    expect(window.use).toHaveBeenCalledTimes(2)
  })

  it('slide có hiệu ứng lặp mãi, PowerPoint bận nên chưa biết slide mấy: thấy cửa sổ chiếu là đưa lên hình luôn (26/12)', async () => {
    const { top, lyrics, pictures, plan } = setup([MAIN])
    await plan().screen?.prepare('_HDMI hình')
    lyrics.pushLocalSlide(slide(null))
    top('powerpoint', 'M1')
    expect(plan().screen?.visible()).toBe(false)
    top('powerpoint', 'M1', 7, true)
    expect(pictures).toEqual([true])
    lyrics.pushLocalSlide(slide(1))
    top('powerpoint', 'M1')
    expect(pictures).toEqual([true])
    top(null)
    expect(pictures).toEqual([true, false])
  })

  it('1 màn hình: FreeShow đang chiếu mà chưa có cửa sổ thì nhắc cách mở; không hỏi được Windows thì nhắc cắm màn hình', async () => {
    const { top, tops, lyrics, local, plan } = setup([MAIN])
    await plan().screen?.prepare('_HDMI hình')
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    lyrics.freeshowSlide('127.0.0.1', fsSlide(1))
    top(null)
    expect(plan().screen?.visible()).toBe(false)
    expect(local.getState()).toMatchObject({ problem: expect.stringMatching(/Ctrl \+ O/), freeshowFix: true })
    tops(null)
    expect(plan().screen?.visible()).toBe(false)
    expect(local.getState().problem).toMatch(/Windows \+ P/)
  })

  it('FreeShow đặt cửa sổ chiếu ở màn hình chính: báo trước + nút chỉnh, chưa cần bấm chiếu; bấm nút thì chỉnh (Daniel chốt 26/12)', async () => {
    const { top, lyrics, local, freeshowPlace, plan } = setup([MAIN])
    await plan().screen?.prepare('_HDMI hình')
    top(null)
    freeshowPlace.isBlocked.mockReturnValue(true)
    expect(local.getState().freeshowFix).toBe(false) // chưa mở FreeShow
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    expect(local.getState()).toMatchObject({ problem: expect.stringMatching(/1 màn hình/), freeshowFix: true })
    await local.fixFreeshow()
    expect(freeshowPlace.fix).toHaveBeenCalledTimes(1)
    lyrics.pushLocalSlide(slide(1)) // đang chiếu PowerPoint thì đừng nhắc chuyện FreeShow
    top('powerpoint', 'M1')
    expect(local.getState()).toMatchObject({ problem: null, freeshowFix: false })
  })

  it('FreeShow chiếu ở ngoài màn hình (chỗ máy chiếu đã rút): vẫn lấy hình, không cho chỉnh nữa (26/12)', async () => {
    const { top, lyrics, window, local, pictures, plan } = setup([MAIN])
    await plan().screen?.prepare('_HDMI hình')
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    lyrics.freeshowSlide('127.0.0.1', fsSlide(1))
    top('freeshow', 'M1', 7, false, true)
    expect(window.use).toHaveBeenLastCalledWith('freeshow:lop:freeshow.exe')
    expect(pictures).toEqual([true])
    expect(local.getState()).toMatchObject({ problem: null, freeshowFix: false, offScreen: true })
    await expect(local.fixFreeshow()).rejects.toThrow(/chiếu được rồi/)
  })

  it('cắm thêm máy chiếu giữa chừng: quay về lấy màn hình thứ 2, thôi giữ cửa sổ; Lời tự động cũng không đụng tới cửa sổ', async () => {
    const { store, screen, reader, plan } = setup([MAIN])
    await plan().screen?.prepare('_HDMI hình')
    screen.screens.mockResolvedValue([MAIN, BEAMER])
    await plan().screen?.prepare('_HDMI hình')
    expect(plan().screen?.inputName()).toBe(SCREEN_INPUT)
    expect(screen.use).toHaveBeenLastCalledWith('m2')
    expect(reader.hold).toHaveBeenLastCalledWith(false)
    screen.screens.mockResolvedValue([MAIN])
    store.updateLocal({ mode: 'lyrics' })
    await plan().screen?.prepare('_HDMI hình')
    expect(reader.hold).toHaveBeenLastCalledWith(false)
  })
})
