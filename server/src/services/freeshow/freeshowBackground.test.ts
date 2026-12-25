import { describe, expect, it, vi } from 'vitest'
import { BACKGROUND_OUT_MS, createBackgroundWatch } from './freeshowBackground'
import { isShowingOut, readOut } from './freeshowMessages'

const VIDEO = 'C:\\nen\\thien-su.mp4'
const nothing = { id: 'a', out: {} }
const background = { id: 'a', out: { background: { path: VIDEO, type: 'video' } } }

describe('isShowingOut', () => {
  it('slide, hình / video nền, lớp phủ đều là đang chiếu; trống hoặc danh sách rỗng thì không', () => {
    expect(isShowingOut(background)).toBe(true)
    expect(isShowingOut({ out: { slide: { id: 's' } } })).toBe(true)
    expect(isShowingOut({ out: { overlays: ['dong-ho'] } })).toBe(true)
    expect(isShowingOut(nothing)).toBe(false)
    expect(isShowingOut({ out: { slide: null, background: null, overlays: [] } })).toBe(false)
    expect(isShowingOut({ out: null })).toBe(false)
  })

  it('nhiều cửa sổ chiếu: đọc cái đang có slide; dữ liệu lạ thì bỏ', () => {
    expect(readOut([nothing, { id: 'b', out: { slide: { id: 's' } } }])?.id).toBe('b')
    expect(readOut(42)).toBeUndefined()
  })
})

describe('createBackgroundWatch', () => {
  it('bật nền khác thì hỏi lại 1 lần, cùng nền thì thôi, không bao giờ hỏi dồn', () => {
    let clock = 10_000
    const askOut = vi.fn()
    const watch = createBackgroundWatch({ isLocal: true, askOut, now: () => clock })
    watch.seen(nothing)
    watch.changed({ path: 'data:…', filePath: VIDEO })
    watch.changed({ path: 'data:…', filePath: VIDEO })
    expect(askOut).toHaveBeenCalledTimes(1)
    watch.seen(background)
    clock += BACKGROUND_OUT_MS
    watch.changed({ filePath: VIDEO })
    expect(askOut).toHaveBeenCalledTimes(1)
    watch.changed({ path: '' })
    expect(askOut).toHaveBeenCalledTimes(2)
  })

  it('chỉ có nền: FreeShow trên máy chính thì hỏi đều để ẩn kịp lúc tắt; máy khác trong wifi thì không', () => {
    const watch = (isLocal: boolean) => createBackgroundWatch({ isLocal, askOut: () => {}, now: Date.now })
    expect(watch(true).seen(background)).toBe(BACKGROUND_OUT_MS)
    expect(watch(false).seen(background)).toBeUndefined()
    expect(watch(true).seen({ out: { ...background.out, slide: { id: 's' } } })).toBeUndefined()
    expect(watch(true).seen(nothing)).toBeUndefined()
  })
})
