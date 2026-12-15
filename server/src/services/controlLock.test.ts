import { describe, expect, it, vi } from 'vitest'
import { createControlLock, LOCK_TTL_MS, sha256Hex } from './controlLock'

// PIN giả cho test (không phải PIN thật của nhà thờ).
const FAKE_PIN = '5678'

function setup() {
  let clock = 1_000_000
  let counter = 0
  const revoked: Array<[string, string]> = []
  const lock = createControlLock({
    pinSha256: sha256Hex(FAKE_PIN),
    onRevoked: (token, reason) => revoked.push([token, reason]),
    now: () => clock,
    newToken: () => `token-${++counter}`,
  })
  return { lock, revoked, advance: (ms: number) => (clock += ms) }
}

const phone = { deviceName: 'Điện thoại Android', ip: '192.168.1.50', isLocal: false }
const mainPc = { deviceName: 'Máy tính Windows', ip: '127.0.0.1', isLocal: true }

describe('controlLock', () => {
  it('máy chính vào thẳng không cần PIN', () => {
    const { lock } = setup()
    expect(lock.login(mainPc)).toEqual({ ok: true, token: 'token-1', isMainPc: true })
  })

  it('máy khác: thiếu PIN, sai PIN thì bị từ chối; đúng PIN thì vào được', () => {
    const { lock } = setup()
    expect(lock.login(phone)).toEqual({ ok: false, reason: 'pin-required' })
    expect(lock.login({ ...phone, pin: '0000' })).toEqual({ ok: false, reason: 'wrong-pin' })
    expect(lock.login({ ...phone, pin: FAKE_PIN })).toMatchObject({ ok: true, isMainPc: false })
  })

  it('PIN từ .env ghi đè PIN mặc định', () => {
    const lock = createControlLock({ pinSha256: sha256Hex('24680'), onRevoked: vi.fn() })
    expect(lock.login({ ...phone, pin: FAKE_PIN })).toEqual({ ok: false, reason: 'wrong-pin' })
    expect(lock.login({ ...phone, pin: '24680' })).toMatchObject({ ok: true })
  })

  it('máy thứ 2 bị chặn khi đã có máy giữ quyền; máy chính được giành quyền', () => {
    const { lock } = setup()
    lock.login({ ...phone, pin: FAKE_PIN })
    const other = { ...phone, ip: '192.168.1.60', pin: FAKE_PIN }
    expect(lock.login(other)).toEqual({ ok: false, reason: 'locked', holder: phone.deviceName, since: 1_000_000, canTakeover: false })
    expect(lock.login(mainPc)).toMatchObject({ ok: false, reason: 'locked', canTakeover: true })
  })

  it('giành quyền: máy cũ bị báo takeover, token cũ hết hiệu lực', () => {
    const { lock, revoked } = setup()
    lock.login({ ...phone, pin: FAKE_PIN })
    expect(lock.takeover(phone)).toEqual({ ok: false, reason: 'not-main-pc' })
    expect(lock.takeover(mainPc)).toEqual({ ok: true, token: 'token-2', isMainPc: true })
    expect(revoked).toEqual([['token-1', 'takeover']])
    expect(lock.verify('token-1')).toBe(false)
    expect(lock.verify('token-2')).toBe(true)
  })

  it('cùng địa chỉ IP vào lại (tải lại trang) thì thay phiên cũ', () => {
    const { lock, revoked } = setup()
    lock.login({ ...phone, pin: FAKE_PIN })
    expect(lock.login({ ...phone, pin: FAKE_PIN })).toMatchObject({ ok: true, token: 'token-2' })
    expect(revoked).toEqual([['token-1', 'takeover']])
  })

  it('30 giây không liên lạc thì hết quyền; máy khác vào được', () => {
    const { lock, revoked, advance } = setup()
    lock.login({ ...phone, pin: FAKE_PIN })
    advance(LOCK_TTL_MS - 1000)
    expect(lock.touch('token-1')).toBe(true)
    advance(LOCK_TTL_MS - 1000)
    lock.sweep()
    expect(revoked).toEqual([])
    advance(LOCK_TTL_MS + 1)
    expect(lock.verify('token-1')).toBe(false)
    lock.sweep()
    expect(revoked).toEqual([['token-1', 'expired']])
    expect(lock.login({ ...phone, ip: '192.168.1.60', pin: FAKE_PIN })).toMatchObject({ ok: true })
  })

  it('đăng xuất và tắt hệ thống', () => {
    const { lock, revoked } = setup()
    lock.login(mainPc)
    expect(lock.session('token-1')).toEqual({ deviceName: mainPc.deviceName, isMainPc: true })
    lock.logout('token-1')
    expect(lock.verify('token-1')).toBe(false)
    lock.login(mainPc)
    lock.revokeAll('shutdown')
    expect(revoked).toEqual([['token-2', 'shutdown']])
  })
})
