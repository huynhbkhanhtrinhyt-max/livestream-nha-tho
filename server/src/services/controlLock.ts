// Khoá điều khiển: tại 1 thời điểm chỉ 1 máy điều khiển. Máy chính vào không cần PIN và giành quyền được.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import type { RevokeReason } from '../../../shared/protocol'

/** Máy giữ quyền không liên lạc (ping/REST) quá lâu thì mất quyền. */
export const LOCK_TTL_MS = 30_000
const SWEEP_EVERY_MS = 5_000

export function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

interface Lock {
  token: string
  deviceName: string
  ip: string
  isMainPc: boolean
  since: number
  lastSeen: number
}

export interface LoginInput {
  pin?: string
  deviceName: string
  ip: string
  isLocal: boolean
}

export type LoginOutcome =
  | { ok: true; token: string; isMainPc: boolean }
  | { ok: false; reason: 'pin-required' | 'wrong-pin' | 'not-main-pc' }
  | { ok: false; reason: 'locked'; holder: string; since: number; canTakeover: boolean }

export interface ControlLockOptions {
  /** Hash SHA-256 (hex) của PIN đang dùng: từ `.env` CONTROL_PIN hoặc mặc định trong config.ts. */
  pinSha256: string
  /** Máy cũ mất quyền: hub gửi `control:revoked` rồi đóng WebSocket của máy đó. */
  onRevoked: (token: string, reason: RevokeReason) => void
  now?: () => number
  newToken?: () => string
}

export function createControlLock({
  pinSha256,
  onRevoked,
  now = Date.now,
  newToken = () => randomBytes(24).toString('hex'),
}: ControlLockOptions) {
  const expected = Buffer.from(pinSha256, 'hex')
  let lock: Lock | null = null
  let timer: NodeJS.Timeout | null = null

  const isAlive = (l: Lock) => now() - l.lastSeen <= LOCK_TTL_MS
  const active = (): Lock | null => (lock && isAlive(lock) ? lock : null)

  function pinMatches(pin: string): boolean {
    const given = Buffer.from(sha256Hex(pin), 'hex')
    return given.length === expected.length && timingSafeEqual(given, expected)
  }

  function grant(deviceName: string, ip: string, isMainPc: boolean): LoginOutcome {
    const previous = lock
    const at = now()
    lock = { token: newToken(), deviceName, ip, isMainPc, since: at, lastSeen: at }
    if (previous) onRevoked(previous.token, isAlive(previous) ? 'takeover' : 'expired')
    return { ok: true, token: lock.token, isMainPc }
  }

  /** Gỡ khoá đã hết hạn (chạy định kỳ). */
  function sweep(): void {
    if (lock && !isAlive(lock)) {
      const expired = lock
      lock = null
      onRevoked(expired.token, 'expired')
    }
  }

  const holding = (token: string): Lock | null => {
    const current = active()
    return current && current.token === token ? current : null
  }

  return {
    /**
     * Máy khác phải đúng PIN. Đang có máy khác giữ quyền thì trả `locked`.
     * Cùng địa chỉ IP (tải lại trang, mở tab mới trên cùng máy) thì cấp phiên mới thay phiên cũ.
     */
    login({ pin, deviceName, ip, isLocal }: LoginInput): LoginOutcome {
      if (!isLocal) {
        if (pin === undefined) return { ok: false, reason: 'pin-required' }
        if (!pinMatches(pin)) return { ok: false, reason: 'wrong-pin' }
      }
      const current = active()
      if (current && current.ip !== ip) {
        return { ok: false, reason: 'locked', holder: current.deviceName, since: current.since, canTakeover: isLocal }
      }
      return grant(deviceName, ip, isLocal)
    },

    /** Chỉ máy chính: lấy quyền từ máy đang giữ. */
    takeover({ deviceName, ip, isLocal }: Omit<LoginInput, 'pin'>): LoginOutcome {
      if (!isLocal) return { ok: false, reason: 'not-main-pc' }
      return grant(deviceName, ip, true)
    },

    verify: (token: string): boolean => holding(token) !== null,

    /** Máy đang giữ quyền vừa liên lạc: gia hạn. Trả false nếu token không còn hiệu lực. */
    touch(token: string): boolean {
      const current = holding(token)
      if (current) current.lastSeen = now()
      return current !== null
    },

    session(token: string): { deviceName: string; isMainPc: boolean } | null {
      const current = holding(token)
      return current ? { deviceName: current.deviceName, isMainPc: current.isMainPc } : null
    },

    logout(token: string): void {
      if (lock?.token === token) lock = null
    },

    /** Tắt hệ thống: báo máy đang giữ quyền rồi xoá khoá. */
    revokeAll(reason: RevokeReason): void {
      const previous = lock
      lock = null
      if (previous) onRevoked(previous.token, reason)
    },

    sweep,

    start(intervalMs = SWEEP_EVERY_MS): void {
      timer ??= setInterval(sweep, intervalMs)
    },

    stop(): void {
      if (timer) clearInterval(timer)
      timer = null
    },
  }
}

export type ControlLock = ReturnType<typeof createControlLock>
