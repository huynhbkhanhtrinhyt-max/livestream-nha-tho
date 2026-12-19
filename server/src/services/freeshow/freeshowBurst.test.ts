import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFrameBurst, FRAME_BURST_MS, FRAME_KEEPALIVE_MS, FRAME_REFRESH_MS } from './freeshowBurst'

function setup() {
  const log: string[] = []
  const burst = createFrameBurst({
    subscribe: () => log.push('sub'),
    unsubscribe: () => log.push('unsub'),
    flush: () => log.push('flush'),
  })
  return { burst, log }
}

describe('freeshowBurst', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('bật: 1 đợt rồi huỷ (lấy ảnh cuối trước khi huỷ); mỗi 10 giây lấy lại 1 đợt', () => {
    const { burst, log } = setup()
    burst.start()
    vi.advanceTimersByTime(FRAME_BURST_MS)
    expect(log).toEqual(['sub', 'flush', 'unsub'])
    vi.advanceTimersByTime(FRAME_REFRESH_MS - FRAME_BURST_MS)
    expect(log.at(-1)).toBe('sub')
  })

  it('đổi slide giữa đợt thì kéo dài đợt, có giữ đăng ký mỗi 3 giây', () => {
    const { burst, log } = setup()
    burst.start()
    vi.advanceTimersByTime(FRAME_BURST_MS - 100)
    burst.slideChanged()
    vi.advanceTimersByTime(FRAME_KEEPALIVE_MS - FRAME_BURST_MS + 200)
    expect(log).toEqual(['sub', 'sub'])
    vi.advanceTimersByTime(FRAME_BURST_MS)
    expect(log.slice(-2)).toEqual(['flush', 'unsub'])
  })

  it('tắt: huỷ ngay, không lấy đợt nào nữa; slideChanged khi tắt không làm gì', () => {
    const { burst, log } = setup()
    burst.start()
    burst.stop()
    expect(log).toEqual(['sub', 'flush', 'unsub'])
    burst.slideChanged()
    vi.advanceTimersByTime(FRAME_REFRESH_MS * 3)
    expect(log).toHaveLength(3)
  })
})
