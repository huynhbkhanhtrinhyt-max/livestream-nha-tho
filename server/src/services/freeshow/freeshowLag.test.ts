import { describe, expect, it } from 'vitest'
import { createLagMeter, DROP_WINDOW_MS, LOST_AFTER_MS, SLOW_WINDOW_MS } from './freeshowLag'

function setup() {
  let clock = 0
  const lag = createLagMeter(() => clock)
  const wait = (ms: number) => void (clock += ms)
  /** Hỏi mỗi 400 ms, trả lời sau `replyMs`. */
  const poll = (times: number, replyMs: number) => {
    for (let i = 0; i < times; i++) {
      lag.asked()
      wait(replyMs)
      lag.answered()
      wait(Math.max(0, 400 - replyMs))
    }
  }
  return { lag, wait, poll }
}

describe('freeshowLag', () => {
  it('trả lời nhanh: bình thường', () => {
    const { lag, poll } = setup()
    poll(50, 6)
    expect(lag.state()).toBeNull()
  })

  it('khựng 1 lần ngắn thì thôi; khựng 2 lần mới báo, yên 15 giây thì hết', () => {
    const { lag, wait, poll } = setup()
    poll(5, 6)
    poll(1, 2_300)
    poll(5, 6)
    expect(lag.state()).toBeNull()
    poll(1, 2_000)
    expect(lag.state()).toBe('slow')
    poll(10, 6)
    wait(SLOW_WINDOW_MS)
    expect(lag.state()).toBeNull()
  })

  it('FreeShow bỏ sót vài câu trả lời mà mạng vẫn tốt: không báo nhầm', () => {
    const { lag, wait, poll } = setup()
    for (let i = 0; i < 30; i++) {
      lag.asked() // câu này không bao giờ được trả lời
      wait(400)
      poll(3, 6)
      expect(lag.state()).toBeNull()
    }
  })

  it('mạng trễ đều 2 giây (câu nhẹ gối nhau nên không thấy): câu hỏi thăm phát hiện', () => {
    const { lag, wait } = setup()
    for (let i = 0; i < 2; i++) {
      lag.probed()
      wait(2_000)
      lag.probeAnswered()
      wait(2_000)
    }
    expect(lag.state()).toBe('slow')
  })

  it('im hẳn quá 3 giây: báo ngay', () => {
    const { lag, wait, poll } = setup()
    poll(3, 6)
    lag.asked()
    wait(3_100)
    expect(lag.state()).toBe('slow')
    lag.answered()
    wait(5_000)
    expect(lag.state()).toBe('slow') // còn hiện thêm vài giây, không vừa hiện đã tắt
  })

  it('FreeShow bản cũ không bao giờ trả lời câu nhẹ: không báo nhầm', () => {
    const { lag, wait } = setup()
    for (let i = 0; i < 100; i++) {
      lag.asked()
      wait(400)
    }
    expect(lag.state()).toBeNull()
  })

  it('rớt rồi nối lại liên tục (như 24/12 07:36): chập chờn; yên 40 giây thì hết', () => {
    const { lag, wait } = setup()
    for (let i = 0; i < 2; i++) {
      lag.dropped()
      wait(7_000)
      lag.online()
      wait(8_000)
    }
    expect(lag.state()).toBe('unstable')
    wait(DROP_WINDOW_MS)
    expect(lag.state()).toBeNull()
  })

  it('mất 1 lần: chờ 8 giây mới báo không thấy máy, nối lại thì hết', () => {
    const { lag, wait } = setup()
    lag.dropped()
    expect(lag.state()).toBeNull()
    wait(LOST_AFTER_MS)
    expect(lag.state()).toBe('lost')
    lag.online()
    expect(lag.state()).toBeNull()
  })
})
