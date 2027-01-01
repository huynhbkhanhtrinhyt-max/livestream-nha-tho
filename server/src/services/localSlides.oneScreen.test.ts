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

  it('1 màn hình: FreeShow đang chiếu mà chưa có cửa sổ thì nhắc cách mở, không bắt chỉnh lại; không hỏi được Windows thì nhắc cắm màn hình', async () => {
    const { top, tops, lyrics, local, freeshowSetup, plan } = setup([MAIN])
    await plan().screen?.prepare('_HDMI hình')
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    lyrics.freeshowSlide('127.0.0.1', fsSlide(1))
    top(null)
    expect(plan().screen?.visible()).toBe(false)
    expect(local.getState()).toMatchObject({ problem: expect.stringMatching(/Bấm 1 ô slide/), freeshowFix: false })
    freeshowSetup.isRefused.mockReturnValue(true) // đã bảo chiếu mà không thấy cửa sổ: cho chỉnh lại
    expect(local.getState()).toMatchObject({ problem: expect.stringMatching(/1 màn hình/), freeshowFix: true })
    freeshowSetup.isRefused.mockReturnValue(false)
    freeshowSetup.api.mockReturnValue('off') // chưa có bảng slide để bấm
    expect(local.getState()).toMatchObject({ problem: expect.stringMatching(/Ctrl \+ O/), freeshowFix: true })
    tops(null)
    expect(plan().screen?.visible()).toBe(false)
    expect(local.getState().problem).toMatch(/Windows \+ P/)
  })

  it('FreeShow đặt cửa sổ chiếu ở màn hình chính: báo trước + nút chỉnh, chưa cần bấm chiếu; bấm nút thì chỉnh (Daniel chốt 26/12)', async () => {
    const { top, lyrics, local, freeshowSetup, plan } = setup([MAIN])
    await plan().screen?.prepare('_HDMI hình')
    top(null)
    freeshowSetup.isBlocked.mockReturnValue(true)
    expect(local.getState().freeshowFix).toBe(false) // chưa mở FreeShow
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    expect(local.getState()).toMatchObject({ problem: expect.stringMatching(/1 màn hình/), freeshowFix: true })
    await local.fixFreeshow()
    expect(freeshowSetup.fix).toHaveBeenCalledWith(true)
    lyrics.pushLocalSlide(slide(1)) // đang chiếu PowerPoint thì đừng nhắc chuyện FreeShow
    top('powerpoint', 'M1')
    expect(local.getState()).toMatchObject({ problem: null, freeshowFix: false })
  })

  it('FreeShow chưa bật API: hiện nút chỉnh dù đang Tắt hay đang chiếu được, chỉ khi FreeShow đang mở (Daniel yêu cầu 26/12)', async () => {
    const { top, store, lyrics, local, freeshowSetup, plan } = setup([MAIN])
    await plan().screen?.prepare('_HDMI hình')
    freeshowSetup.api.mockReturnValue('off')
    top(null)
    expect(local.getState().freeshowFix).toBe(false)
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    freeshowSetup.isBlocked.mockReturnValue(true) // 1 khung là đủ, khỏi thêm câu vàng thứ hai
    expect(local.getState()).toMatchObject({ problem: null, freeshowFix: true, freeshowApi: 'off' })
    store.updateLocal({ mode: 'off' })
    expect(local.getState().freeshowFix).toBe(true)
    freeshowSetup.api.mockReturnValue('starting')
    expect(local.getState()).toMatchObject({ freeshowFix: false, freeshowApi: 'starting' })
  })

  it('có máy chiếu mà FreeShow chưa bật API: vẫn chỉnh được, không dời cửa sổ chiếu', async () => {
    const { top, lyrics, local, freeshowSetup, plan } = setup()
    await plan().screen?.prepare('_HDMI hình')
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    top('freeshow')
    freeshowSetup.api.mockReturnValue('off')
    await local.fixFreeshow()
    expect(freeshowSetup.fix).toHaveBeenCalledWith(false)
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

  it('cắm thêm máy chiếu giữa chừng: quay về lấy màn hình thứ 2, thôi giữ cửa sổ; rút ra thì giữ lại, kể cả ở Lời tự động', async () => {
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
    expect(reader.hold).toHaveBeenLastCalledWith(true)
  })

  it('chưa mở OBS vẫn biết máy có 1 màn hình nhờ Windows: slide nằm phía sau, không che màn hình điều khiển (Daniel gặp 31/12)', () => {
    const { reader, monitors } = setup([])
    monitors(1)
    expect(reader.hold).toHaveBeenLastCalledWith(true)
    monitors(2)
    expect(reader.hold).toHaveBeenLastCalledWith(false)
  })
})
