import { describe, expect, it } from 'vitest'
import { createFallbackPolicy, MAX_DOWNGRADES, WEAK_RETRY_MS, WEBRTC_RETRY_MS } from './fallbackPolicy'

/** WebRTC hỏng thật 2 lần liền → chuyển HLS. */
function downgrade(policy: ReturnType<typeof createFallbackPolicy>) {
  expect(policy.fail('error')).toBe(false)
  expect(policy.fail('error')).toBe(true)
}

describe('fallbackPolicy', () => {
  it('WebRTC hỏng thật 2 lần liền thì chuyển HLS', () => {
    const policy = createFallbackPolicy(true)
    downgrade(policy)
  })

  it('mất mạng (wifi chập chờn) không tính là WebRTC hỏng', () => {
    const policy = createFallbackPolicy(true)
    expect(policy.fail('error')).toBe(false) // hình đứng lúc wifi mất
    for (let i = 0; i < 10; i += 1) expect(policy.fail('network')).toBe(false)
    policy.playing()
    expect(policy.fail('error')).toBe(false)
    expect(policy.webrtcRetryMs()).toBeNull()
  })

  it('"chưa phát" (404) hoặc ra hình được thì đếm lại từ đầu', () => {
    const policy = createFallbackPolicy(true)
    policy.fail('error')
    policy.fail('offline')
    expect(policy.fail('error')).toBe(false)
    policy.playing()
    expect(policy.fail('error')).toBe(false)
  })

  it('máy không xem được HLS thì không bao giờ chuyển', () => {
    const policy = createFallbackPolicy(false)
    for (let i = 0; i < 5; i += 1) expect(policy.fail('error')).toBe(false)
    expect(policy.webrtcRetryMs()).toBeNull()
  })

  it('bị chuyển HLS: 60 giây sau thử lại WebRTC, lần 2 chờ 5 phút, lần 3 thì ở HLS luôn', () => {
    const policy = createFallbackPolicy(true)
    expect(policy.webrtcRetryMs()).toBeNull() // chưa bị chuyển lần nào (vd ?mode=hls)
    downgrade(policy)
    expect(policy.webrtcRetryMs()).toBe(60_000)
    downgrade(policy)
    expect(policy.webrtcRetryMs()).toBe(5 * 60_000)
    expect(WEBRTC_RETRY_MS).toHaveLength(MAX_DOWNGRADES - 1)
    downgrade(policy)
    expect(policy.webrtcRetryMs()).toBeNull()
  })

  it('có tiếng không có hình: chuyển HLS ngay, không quay lại WebRTC (quay lại là đen tiếp)', () => {
    const policy = createFallbackPolicy(true)
    expect(policy.fail('no-picture')).toBe(true)
    expect(policy.webrtcRetryMs()).toBeNull()
    expect(createFallbackPolicy(false).fail('no-picture')).toBe(false)
  })

  it('tiếng chạy mà hình tới muộn (có thể do wifi yếu): chuyển HLS ngay nhưng sau vẫn thử lại WebRTC', () => {
    const policy = createFallbackPolicy(true)
    expect(policy.fail('late-picture')).toBe(true)
    expect(policy.webrtcRetryMs()).toBe(WEBRTC_RETRY_MS[0])
  })

  it('hình đứng mà tiếng vẫn chạy (TV TCL 24/12): lần đầu nối lại, lần 2 trong buổi thì ở HLS luôn, dù giữa 2 lần xem tốt', () => {
    const policy = createFallbackPolicy(true)
    expect(policy.fail('frozen')).toBe(false)
    policy.playing()
    expect(policy.fail('frozen')).toBe(true)
    expect(policy.webrtcRetryMs()).toBeNull()
    const noHls = createFallbackPolicy(false)
    for (let i = 0; i < 5; i += 1) expect(noHls.fail('frozen')).toBe(false)
  })

  it('bản nhẹ mà vẫn yếu: sang HLS, 5 phút sau thử lại WebRTC 1 lần, yếu lại thì ở HLS luôn', () => {
    const policy = createFallbackPolicy(true)
    expect(policy.weak()).toBe(true)
    expect(policy.webrtcRetryMs()).toBe(WEAK_RETRY_MS)
    expect(policy.weak()).toBe(true)
    expect(policy.webrtcRetryMs()).toBeNull()
    expect(createFallbackPolicy(false).weak()).toBe(false)
  })

  it('sau khi chuyển HLS, quay lại WebRTC phải hỏng đủ 2 lần mới chuyển tiếp', () => {
    const policy = createFallbackPolicy(true)
    downgrade(policy)
    expect(policy.fail('error')).toBe(false)
  })
})
