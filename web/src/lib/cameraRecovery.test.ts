import { describe, expect, it } from 'vitest'
import {
  BLOCKED_POLL_MS,
  BLOCKED_RETRY_MS,
  linkStateOf,
  nextPollMs,
  POLL_MS,
  reopenDelayMs,
  RETRY_MS,
  trackProblem,
  whipRetryMs,
} from '@/lib/cameraRecovery'
import { WhipError } from '@/lib/whipPublisher'

describe('linkStateOf / nextPollMs', () => {
  it('link bị xoá (404): thôi hỏi, không làm máy chính chặn điện thoại', () => {
    expect(linkStateOf(404)).toBe('gone')
    expect(nextPollMs('gone')).toBeNull()
  })

  it('bị chặn (429): hỏi thưa 30 giây', () => {
    expect(linkStateOf(429)).toBe('blocked')
    expect(nextPollMs('blocked')).toBe(BLOCKED_POLL_MS)
  })

  it('bình thường / mất mạng / máy chủ lỗi: hỏi mỗi giây', () => {
    expect(linkStateOf(200)).toBe('ok')
    expect(linkStateOf(null)).toBe('offline')
    expect(linkStateOf(502)).toBe('offline')
    expect(nextPollMs('ok')).toBe(POLL_MS)
    expect(nextPollMs('offline')).toBe(POLL_MS)
  })
})

describe('whipRetryMs', () => {
  it('link sai / bị chặn: thử lại thưa; lỗi mạng: 3 giây', () => {
    expect(whipRetryMs(new WhipError(404))).toBe(BLOCKED_RETRY_MS)
    expect(whipRetryMs(new WhipError(429))).toBe(BLOCKED_RETRY_MS)
    expect(whipRetryMs(new WhipError(502))).toBe(RETRY_MS)
    expect(whipRetryMs(new TypeError('Failed to fetch'))).toBe(RETRY_MS)
    // 30 giây/lần → 2 lần/phút, dưới ngưỡng chặn 10 lần/phút
    expect(60_000 / BLOCKED_RETRY_MS).toBeLessThan(10)
  })
})

describe('trackProblem', () => {
  const video = { kind: 'video', readyState: 'live', muted: false } as const
  const audio = { kind: 'audio', readyState: 'live', muted: false } as const

  it('camera đang chạy thì không sao', () => {
    expect(trackProblem([video, audio])).toBeNull()
  })

  it('camera bị tắt (khoá màn hình, cuộc gọi) → ended', () => {
    expect(trackProblem([{ ...video, readyState: 'ended' }, audio])).toBe('ended')
    expect(trackProblem([video, { ...audio, readyState: 'ended' }])).toBe('ended')
  })

  it('hình tạm tắt → muted (tiếng tạm tắt thì không tính)', () => {
    expect(trackProblem([{ ...video, muted: true }])).toBe('muted')
    expect(trackProblem([video, { ...audio, muted: true }])).toBeNull()
  })
})

describe('reopenDelayMs', () => {
  it('mở lại cách lần trước ít nhất 3 giây', () => {
    expect(reopenDelayMs(10_000, 10_500)).toBe(2500)
    expect(reopenDelayMs(10_000, 20_000)).toBe(0)
  })
})
