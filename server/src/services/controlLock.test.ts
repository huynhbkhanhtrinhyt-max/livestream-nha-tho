import { describe, expect, it, vi } from 'vitest'
import { createControlLock, LOCK_TTL_MS, sha256Hex } from './controlLock'

// PIN giả cho test (không phải PIN thật của nhà thờ).
const FAKE_PIN = '5678'

function setup() {
  let clock = 1_000_000
  let counter = 0
  const revoked: Array<[string, string]> = []
  const onListChange = vi.fn()
  const lock = createControlLock({
    pinSha256: sha256Hex(FAKE_PIN),
    onRevoked: (token, reason) => revoked.push([token, reason]),
    onListChange,
    now: () => clock,
    newToken: () => `token-${++counter}`,
    newId: () => `id-${counter}`,
  })
  return { lock, revoked, onListChange, advance: (ms: number) => (clock += ms) }
}

const phone = { deviceName: 'Điện thoại Android', isLocal: false }
const mainPc = { deviceName: 'Máy tính Windows', isLocal: true }

describe('controlLock (nhiều máy cùng điều khiển)', () => {
  it('máy chính vào thẳng không cần PIN', () => {
    const { lock } = setup()
    expect(lock.login(mainPc)).toEqual({ ok: true, token: 'token-1', id: 'id-1', isMainPc: true })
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

  it('máy chính và điện thoại cùng điều khiển, không ai bị đẩy ra', () => {
    const { lock, revoked } = setup()
    lock.login(mainPc)
    lock.login({ ...phone, pin: FAKE_PIN })
    expect(lock.verify('token-1')).toBe(true)
    expect(lock.verify('token-2')).toBe(true)
    expect(revoked).toEqual([])
    expect(lock.list()).toEqual([
      { id: 'id-1', deviceName: mainPc.deviceName, isMainPc: true, since: 1_000_000 },
      { id: 'id-2', deviceName: phone.deviceName, isMainPc: false, since: 1_000_000 },
    ])
  })

  it('danh sách không lộ token', () => {
    const { lock } = setup()
    lock.login(mainPc)
    expect(JSON.stringify(lock.list())).not.toContain('token-1')
  })

  it('cho thoát: máy bị báo kicked, token hết hiệu lực, danh sách cập nhật', () => {
    const { lock, revoked, onListChange } = setup()
    lock.login(mainPc)
    lock.login({ ...phone, pin: FAKE_PIN })
    onListChange.mockClear()
    expect(lock.kick('id-2')).toBe(true)
    expect(revoked).toEqual([['token-2', 'kicked']])
    expect(lock.verify('token-2')).toBe(false)
    expect(lock.list().map((c) => c.id)).toEqual(['id-1'])
    expect(onListChange).toHaveBeenCalledOnce()
    expect(lock.kick('id-2')).toBe(false)
  })

  it('30 giây không liên lạc thì hết hạn', () => {
    const { lock, revoked, advance } = setup()
    lock.login({ ...phone, pin: FAKE_PIN })
    advance(LOCK_TTL_MS - 1000)
    expect(lock.touch('token-1')).toBe(true)
    advance(LOCK_TTL_MS - 1000)
    lock.sweep()
    expect(revoked).toEqual([])
    advance(LOCK_TTL_MS + 1)
    expect(lock.verify('token-1')).toBe(false)
    expect(lock.list()).toEqual([])
    lock.sweep()
    expect(revoked).toEqual([['token-1', 'expired']])
  })

  it('đăng xuất và tắt hệ thống', () => {
    const { lock, revoked } = setup()
    lock.login(mainPc)
    expect(lock.session('token-1')).toEqual({ id: 'id-1', deviceName: mainPc.deviceName, isMainPc: true })
    lock.logout('token-1')
    expect(lock.verify('token-1')).toBe(false)
    expect(revoked).toEqual([])
    lock.login(mainPc)
    lock.login({ ...phone, pin: FAKE_PIN })
    lock.revokeAll('shutdown')
    expect(revoked).toEqual([
      ['token-2', 'shutdown'],
      ['token-3', 'shutdown'],
    ])
  })
})
