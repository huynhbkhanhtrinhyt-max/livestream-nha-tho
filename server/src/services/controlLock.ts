// Phiên điều khiển: máy nào có PIN cũng vào điều khiển được, NHIỀU MÁY CÙNG LÚC (Daniel chốt 16/12: máy chính
// + điện thoại song song, không còn "giành quyền"). Máy chính vào không cần PIN và được "Cho thoát" máy khác.
// Máy im lặng (không ping/pong/REST) quá 30 giây thì phiên hết hạn.
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import type { Controller, RevokeReason } from '../../../shared/protocol'

/** Máy không liên lạc (ping/pong/REST) quá lâu thì phiên hết hạn. Phải dài hơn nhịp ping của hub (15 giây). */
export const LOCK_TTL_MS = 30_000
const SWEEP_EVERY_MS = 5_000

export function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

interface Session {
  /** Mã công khai (gửi cho mọi máy trong danh sách); `token` thì chỉ máy đó biết. */
  id: string
  token: string
  deviceName: string
  isMainPc: boolean
  since: number
  lastSeen: number
}

export interface LoginInput {
  pin?: string
  deviceName: string
  isLocal: boolean
}

export type LoginOutcome =
  | { ok: true; token: string; id: string; isMainPc: boolean }
  | { ok: false; reason: 'pin-required' | 'wrong-pin' }

export interface SessionInfo {
  id: string
  deviceName: string
  isMainPc: boolean
}

export interface ControlLockOptions {
  /** Hash SHA-256 (hex) của PIN đang dùng: từ `.env` CONTROL_PIN hoặc mặc định trong config.ts. */
  pinSha256: string
  /** Máy bị thoát: hub gửi `control:revoked` rồi đóng WebSocket của máy đó. */
  onRevoked: (token: string, reason: RevokeReason) => void
  /** Danh sách máy điều khiển đổi (vào, thoát, hết hạn): đẩy dashboard ngay. */
  onListChange?: () => void
  now?: () => number
  newToken?: () => string
  newId?: () => string
}

export function createControlLock({
  pinSha256,
  onRevoked,
  onListChange = () => {},
  now = Date.now,
  newToken = () => randomBytes(24).toString('hex'),
  newId = randomUUID,
}: ControlLockOptions) {
  const expected = Buffer.from(pinSha256, 'hex')
  const sessions = new Map<string, Session>()
  let timer: NodeJS.Timeout | null = null

  const isAlive = (s: Session) => now() - s.lastSeen <= LOCK_TTL_MS
  const alive = (token: string): Session | null => {
    const s = sessions.get(token)
    return s && isAlive(s) ? s : null
  }

  function pinMatches(pin: string): boolean {
    const given = Buffer.from(sha256Hex(pin), 'hex')
    return given.length === expected.length && timingSafeEqual(given, expected)
  }

  function remove(token: string, reason: RevokeReason | null): void {
    if (!sessions.delete(token)) return
    if (reason) onRevoked(token, reason)
    onListChange()
  }

  /** Gỡ phiên đã hết hạn (chạy định kỳ). */
  function sweep(): void {
    for (const s of [...sessions.values()]) if (!isAlive(s)) remove(s.token, 'expired')
  }

  return {
    /** Máy chính vào thẳng; máy khác phải đúng PIN. Không giới hạn số máy. */
    login({ pin, deviceName, isLocal }: LoginInput): LoginOutcome {
      if (!isLocal) {
        if (pin === undefined) return { ok: false, reason: 'pin-required' }
        if (!pinMatches(pin)) return { ok: false, reason: 'wrong-pin' }
      }
      const at = now()
      const session: Session = { token: newToken(), id: newId(), deviceName, isMainPc: isLocal, since: at, lastSeen: at }
      sessions.set(session.token, session)
      onListChange()
      return { ok: true, token: session.token, id: session.id, isMainPc: isLocal }
    },

    verify: (token: string): boolean => alive(token) !== null,

    /** Máy vừa liên lạc: gia hạn. Trả false nếu phiên không còn. */
    touch(token: string): boolean {
      const s = alive(token)
      if (s) s.lastSeen = now()
      return s !== null
    },

    session(token: string): SessionInfo | null {
      const s = alive(token)
      return s ? { id: s.id, deviceName: s.deviceName, isMainPc: s.isMainPc } : null
    },

    /** Các máy đang điều khiển, máy vào trước đứng trước. */
    list(): Controller[] {
      return [...sessions.values()]
        .filter(isAlive)
        .sort((a, b) => a.since - b.since)
        .map(({ id, deviceName, isMainPc, since }) => ({ id, deviceName, isMainPc, since }))
    },

    /** Máy chính "Cho thoát" một máy. Trả false nếu máy đó đã thoát rồi. */
    kick(id: string): boolean {
      const target = [...sessions.values()].find((s) => s.id === id)
      if (!target) return false
      remove(target.token, 'kicked')
      return true
    },

    logout(token: string): void {
      remove(token, null)
    },

    /** Tắt hệ thống: báo mọi máy rồi xoá hết phiên. */
    revokeAll(reason: RevokeReason): void {
      for (const token of [...sessions.keys()]) remove(token, reason)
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
