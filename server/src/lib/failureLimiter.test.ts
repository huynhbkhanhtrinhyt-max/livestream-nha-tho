import { describe, expect, it } from 'vitest'
import { createFailureLimiter } from './failureLimiter'

describe('failureLimiter', () => {
  it('5 lần sai trong 1 phút thì chặn, qua 1 phút thì mở lại', () => {
    let clock = 0
    const limiter = createFailureLimiter({ max: 5, windowMs: 60_000, now: () => clock })
    for (let i = 0; i < 4; i++) limiter.fail('192.168.1.50')
    expect(limiter.isBlocked('192.168.1.50')).toBe(false)
    limiter.fail('192.168.1.50')
    expect(limiter.isBlocked('192.168.1.50')).toBe(true)
    expect(limiter.isBlocked('192.168.1.60')).toBe(false)
    clock += 60_001
    expect(limiter.isBlocked('192.168.1.50')).toBe(false)
  })

  it('đăng nhập đúng thì xoá số lần sai', () => {
    const limiter = createFailureLimiter({ max: 2 })
    limiter.fail('a')
    limiter.fail('a')
    limiter.reset('a')
    expect(limiter.isBlocked('a')).toBe(false)
  })
})
