import { describe, expect, it } from 'vitest'
import { DASHBOARD_LOST_MS, isLinkLost } from './dashboardLink'

describe('isLinkLost', () => {
  it('máy chính gửi số liệu mỗi 2 giây: trễ 1–2 nhịp chưa báo, im lâu mới báo mất kết nối', () => {
    expect(isLinkLost(1000, 1000 + 4500)).toBe(false)
    expect(isLinkLost(1000, 1000 + DASHBOARD_LOST_MS)).toBe(true)
  })
})
