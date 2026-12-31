import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createOwnCover, OWN_COVER_MS, READY_WAIT_MS } from './ownCover'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function setup() {
  let run = 0
  let count = 0
  const onChange = vi.fn()
  const cover = createOwnCover({ run: () => run, onChange })
  return { cover, onChange, set: (next: boolean) => void (run = next ? ++count : 0) }
}

describe('bài FreeShow tự chiếu đè lên slide PowerPoint (31/12)', () => {
  it('trang vẽ xong thì cửa sổ mới hiện; phủ kín rồi mới tắt hình ở dưới', () => {
    const { cover, set, onChange } = setup()
    expect([cover.drawing(), cover.covered()]).toEqual([false, false])
    set(true)
    expect([cover.drawing(), cover.covered()]).toEqual([true, false])
    cover.ready()
    expect(cover.drawing()).toBe(false)
    expect(onChange).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(OWN_COVER_MS)
    expect(cover.covered()).toBe(true)
  })

  it('trang không báo thì vẫn hiện sau một lúc', () => {
    const { cover, set } = setup()
    set(true)
    expect(cover.drawing()).toBe(true)
    vi.advanceTimersByTime(READY_WAIT_MS)
    expect(cover.drawing()).toBe(false)
  })

  it('thôi chiếu rồi chiếu lại ngay: tính lại từ đầu, hẹn giờ cũ không có tác dụng', () => {
    const { cover, set } = setup()
    set(true)
    cover.covered()
    vi.advanceTimersByTime(OWN_COVER_MS - 100)
    set(false) // không ai hỏi gì ở giữa (lỗi gặp lúc đo 31/12)
    set(true)
    expect(cover.drawing()).toBe(true)
    vi.advanceTimersByTime(200)
    expect(cover.covered()).toBe(false)
  })
})
