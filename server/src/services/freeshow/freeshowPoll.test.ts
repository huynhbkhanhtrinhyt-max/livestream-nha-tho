import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONFIRM_MS, OUT_POLL_MS, OUT_TIMEOUT_MS, PROGRESS_GIVE_UP_MS, PROGRESS_POLL_MS, SAFETY_OUT_MS, createSlidePoll } from './freeshowPoll'

/** Trả lời REQUEST_PROGRESS (đã chụp lại từ FreeShow 1.6.8 ngày 23/12, bỏ bớt trường). */
const reply = (currentShowSlide: number, song = 'A') => ({
  progress: { currentShowSlide, slidesLength: song === '' ? 0 : 11, layoutGroups: song === '' ? [] : [{ name: `Verse ${song}` }], projectItems: [], currentProjectIndexes: [] },
})

function setup() {
  const askOut = vi.fn()
  const askProgress = vi.fn()
  const onIndex = vi.fn()
  const poll = createSlidePoll({ askOut, askProgress, onIndex })
  poll.start()
  poll.out(false)
  poll.progress(reply(0))
  askOut.mockClear()
  /** FreeShow trả lời câu nhẹ đều đặn trong `ms`. */
  const run = (ms: number, slide: number, song = 'A') => {
    for (let t = 0; t < ms; t += PROGRESS_POLL_MS) {
      vi.advanceTimersByTime(PROGRESS_POLL_MS)
      poll.progress(reply(slide, song))
    }
  }
  return { poll, askOut, askProgress, onIndex, run }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('freeshowPoll', () => {
  it('đứng yên: hỏi câu nhẹ đều đặn, OUT chỉ lâu lâu 1 lần (bản cũ hỏi OUT mỗi giây làm nghẽn wifi)', () => {
    const { askOut, askProgress, run } = setup()
    askProgress.mockClear()
    run(SAFETY_OUT_MS - PROGRESS_POLL_MS, 0)
    expect(askOut).not.toHaveBeenCalled()
    expect(askProgress.mock.calls.length).toBeGreaterThan(20)
    run(PROGRESS_POLL_MS, 0)
    expect(askOut).toHaveBeenCalledTimes(1)
  })

  it('bấm slide liên tục trong cùng bài: báo từng slide ngay, chỉ hỏi OUT 1 lần khi đã dừng', () => {
    const { askOut, onIndex, run } = setup()
    for (const slide of [1, 2, 3, 4]) run(PROGRESS_POLL_MS, slide)
    expect(onIndex.mock.calls).toEqual([[1], [2], [3], [4]])
    expect(askOut).not.toHaveBeenCalled()
    run(CONFIRM_MS, 4)
    expect(askOut).toHaveBeenCalledTimes(1)
    expect(onIndex).toHaveBeenCalledTimes(4)
  })

  it('sang bài khác, tắt slide: hỏi OUT ngay, không đoán lời', () => {
    const { poll, askOut, onIndex, run } = setup()
    run(PROGRESS_POLL_MS, 0, 'B')
    expect(askOut).toHaveBeenCalledTimes(1)
    poll.out(false)
    run(PROGRESS_POLL_MS, -1, '')
    expect(askOut).toHaveBeenCalledTimes(2)
    expect(onIndex).not.toHaveBeenCalled()
  })

  it('sang bài có cùng số slide, cùng tên phần: câu nhẹ không thấy gì đổi, tin OUT_SLIDE_CACHE làm hỏi OUT', () => {
    const { poll, askOut, run } = setup()
    poll.nudge()
    poll.nudge()
    run(CONFIRM_MS, 0)
    expect(askOut).toHaveBeenCalledTimes(1)
  })

  it('OUT chưa trả lời: không hỏi chồng, trả lời xong mới hỏi tiếp 1 lần; quá hạn thì hỏi lại', () => {
    const { poll, askOut, run } = setup()
    run(PROGRESS_POLL_MS, 0, 'B')
    run(PROGRESS_POLL_MS, 0, 'C')
    run(PROGRESS_POLL_MS, 0, 'D')
    expect(askOut).toHaveBeenCalledTimes(1)
    poll.out(false)
    expect(askOut).toHaveBeenCalledTimes(2)
    run(OUT_TIMEOUT_MS, 0, 'D')
    run(PROGRESS_POLL_MS, 0, 'E')
    expect(askOut).toHaveBeenCalledTimes(3)
  })

  it('FreeShow cũ không trả lời câu nhẹ: hỏi OUT mỗi giây như trước; trả lời được lại thì thôi', () => {
    const { poll, askOut, run } = setup()
    vi.advanceTimersByTime(PROGRESS_GIVE_UP_MS + PROGRESS_POLL_MS)
    poll.out(false)
    askOut.mockClear()
    for (let i = 0; i < 5; i++) {
      vi.advanceTimersByTime(OUT_POLL_MS + PROGRESS_POLL_MS)
      poll.out(false)
    }
    expect(askOut.mock.calls.length).toBeGreaterThanOrEqual(4)
    run(PROGRESS_POLL_MS, 0)
    askOut.mockClear()
    run(OUT_POLL_MS * 3, 0)
    expect(askOut).not.toHaveBeenCalled()
  })

  it('đang chiếu Kinh Thánh / chữ tạm: chữ chỉ có trong OUT nên hỏi OUT đều', () => {
    const { poll, askOut, run } = setup()
    poll.out(true)
    run(OUT_POLL_MS + PROGRESS_POLL_MS, 0)
    expect(askOut).toHaveBeenCalledTimes(1)
  })

  it('dữ liệu lạ, đã dừng: bỏ qua', () => {
    const { poll, askOut, askProgress, onIndex } = setup()
    poll.progress({ progress: 'hỏng' })
    poll.stop()
    askProgress.mockClear()
    poll.progress(reply(5))
    poll.nudge()
    vi.advanceTimersByTime(60_000)
    expect(askProgress).not.toHaveBeenCalled()
    expect(askOut).not.toHaveBeenCalled()
    expect(onIndex).not.toHaveBeenCalled()
  })
})
