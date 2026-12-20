import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createSnapshots,
  SNAPSHOT_FOLLOW_MAX,
  SNAPSHOT_MAX_MISSES,
  SNAPSHOT_MIN_GAP_MS,
  SNAPSHOT_REFRESH_MS,
  SNAPSHOT_SETTLE_MS,
  SNAPSHOT_TIMEOUT_MS,
} from './freeshowSnapshot'

function setup() {
  const request = vi.fn()
  const onUnsupported = vi.fn()
  const snaps = createSnapshots({ request, onUnsupported })
  /** FreeShow gửi ảnh về. */
  const answer = () => snaps.received()
  return { snaps, request, onUnsupported, answer }
}

describe('freeshowSnapshot', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('bật thì chụp ngay; chưa nhận ảnh thì không xin chồng, nhận xong mới xin tiếp', () => {
    const { snaps, request, answer } = setup()
    snaps.start()
    expect(request).toHaveBeenCalledTimes(1)
    expect(snaps.busy()).toBe(true)
    snaps.slideChanged()
    vi.advanceTimersByTime(SNAPSHOT_SETTLE_MS + SNAPSHOT_MIN_GAP_MS)
    expect(request).toHaveBeenCalledTimes(1) // ảnh lớn đang tải: không xin chồng
    answer()
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('chụp lại mỗi 10 giây', () => {
    const { snaps, request, answer } = setup()
    snaps.start()
    answer()
    vi.advanceTimersByTime(SNAPSHOT_REFRESH_MS - 1)
    expect(request).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('đổi slide: chụp khi chuyển xong + 1 tấm để so; bấm slide liên tục thì chỉ chụp slide cuối', () => {
    const { snaps, request, answer } = setup()
    snaps.start()
    answer()
    vi.advanceTimersByTime(SNAPSHOT_MIN_GAP_MS)
    snaps.slideChanged()
    vi.advanceTimersByTime(300)
    snaps.slideChanged() // bấm slide tiếp ngay
    vi.advanceTimersByTime(SNAPSHOT_SETTLE_MS - 1)
    expect(request).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(request).toHaveBeenCalledTimes(2)
    answer()
    vi.advanceTimersByTime(SNAPSHOT_MIN_GAP_MS)
    expect(request).toHaveBeenCalledTimes(3) // tấm để so
    snaps.received(false) // giống tấm trước: slide đã đứng yên
    vi.advanceTimersByTime(SNAPSHOT_REFRESH_MS - 2 * SNAPSHOT_MIN_GAP_MS - 300 - SNAPSHOT_SETTLE_MS - 1)
    expect(request).toHaveBeenCalledTimes(3) // chưa tới lượt chụp định kỳ
  })

  it('slide chuyển chậm (tấm sau khác tấm trước): chụp thêm, tối đa 1 + SNAPSHOT_FOLLOW_MAX tấm', () => {
    const { snaps, request, answer } = setup()
    snaps.start()
    answer()
    vi.advanceTimersByTime(SNAPSHOT_MIN_GAP_MS)
    snaps.slideChanged()
    vi.advanceTimersByTime(SNAPSHOT_SETTLE_MS)
    for (let i = 0; i < 1 + SNAPSHOT_FOLLOW_MAX; i++) {
      expect(request).toHaveBeenCalledTimes(2 + i)
      snaps.received(true) // còn đang chuyển
      vi.advanceTimersByTime(SNAPSHOT_MIN_GAP_MS)
    }
    expect(request).toHaveBeenCalledTimes(2 + SNAPSHOT_FOLLOW_MAX)
    vi.advanceTimersByTime(SNAPSHOT_MIN_GAP_MS * 3)
    expect(request).toHaveBeenCalledTimes(2 + SNAPSHOT_FOLLOW_MAX)
  })

  it('giữ khoảng cách tối thiểu giữa 2 lệnh (FreeShow bỏ qua lệnh tới quá sớm)', () => {
    const { snaps, request, answer } = setup()
    snaps.start()
    answer()
    vi.advanceTimersByTime(SNAPSHOT_REFRESH_MS - 500)
    snaps.slideChanged() // hẹn chụp lúc 10,5 giây
    vi.advanceTimersByTime(500) // 10 giây: chụp định kỳ
    expect(request).toHaveBeenCalledTimes(2)
    answer()
    vi.advanceTimersByTime(500) // 10,5 giây: mới cách lệnh trước 0,5 giây → chờ
    expect(request).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(SNAPSHOT_MIN_GAP_MS - 500)
    expect(request).toHaveBeenCalledTimes(3)
  })

  it('nhận ảnh do máy khác xin: chờ thêm 1 nhịp rồi mới xin (xin ngay thì FreeShow bỏ qua)', () => {
    const { snaps, request, answer } = setup()
    snaps.start()
    answer()
    vi.advanceTimersByTime(SNAPSHOT_MIN_GAP_MS)
    snaps.slideChanged()
    vi.advanceTimersByTime(SNAPSHOT_SETTLE_MS - 100)
    answer() // ảnh của máy khác tới, mình chưa xin
    vi.advanceTimersByTime(100) // tới giờ chụp slide mới nhưng FreeShow vừa chụp cho máy kia
    expect(request).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(SNAPSHOT_MIN_GAP_MS - 100)
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('không trả lời nhiều lần liên tiếp: báo không hỗ trợ và thôi chụp', () => {
    const { snaps, request, onUnsupported } = setup()
    snaps.start()
    vi.advanceTimersByTime(SNAPSHOT_TIMEOUT_MS * SNAPSHOT_MAX_MISSES)
    expect(onUnsupported).toHaveBeenCalledOnce()
    expect(request).toHaveBeenCalledTimes(SNAPSHOT_MAX_MISSES)
    expect(snaps.busy()).toBe(false)
    vi.advanceTimersByTime(SNAPSHOT_REFRESH_MS * 3)
    expect(request).toHaveBeenCalledTimes(SNAPSHOT_MAX_MISSES)
  })

  it('hỏng 1 lần rồi nhận được ảnh thì đếm lại từ đầu', () => {
    const { snaps, onUnsupported, answer } = setup()
    snaps.start()
    vi.advanceTimersByTime(SNAPSHOT_TIMEOUT_MS) // hỏng lần 1, xin lại ngay
    answer() // lần xin lại có ảnh
    vi.advanceTimersByTime(SNAPSHOT_REFRESH_MS) // lượt chụp định kỳ lại hỏng: vẫn chỉ tính là lần 1
    expect(onUnsupported).not.toHaveBeenCalled()
  })

  it('tắt: không chụp nữa, slideChanged không làm gì', () => {
    const { snaps, request } = setup()
    snaps.start()
    snaps.stop()
    snaps.slideChanged()
    vi.advanceTimersByTime(SNAPSHOT_REFRESH_MS * 3)
    expect(request).toHaveBeenCalledTimes(1)
    expect(snaps.busy()).toBe(false)
  })
})
