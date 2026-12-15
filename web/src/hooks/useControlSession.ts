import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { LockedInfo } from '@shared/protocol'
import { guessDeviceName } from '@/lib/detectDevice'
import { controlService } from '@/services/serviceFactory'
import type { LoginResult, RevokeReason } from '@/services/types'

export type SessionState =
  | { status: 'checking' }
  | { status: 'need-pin'; error: string | null; busy: boolean }
  | { status: 'locked'; locked: LockedInfo; busy: boolean }
  | { status: 'ready'; deviceName: string; isMainPc: boolean }
  | { status: 'revoked'; reason: RevokeReason }
  | { status: 'logged-out' }
  | { status: 'shutdown' }

/** Đăng nhập trang điều khiển: máy chính vào thẳng, máy khác nhập PIN, chỉ 1 máy giữ quyền. */
export function useControlSession() {
  const deviceName = useMemo(() => guessDeviceName(navigator.userAgent), [])
  const [session, setSession] = useState<SessionState>({ status: 'checking' })
  const lastPin = useRef<string | undefined>(undefined)

  const apply = useCallback((result: LoginResult) => {
    if (result.ok) setSession({ status: 'ready', deviceName: result.deviceName, isMainPc: result.isMainPc })
    else if (result.reason === 'locked') setSession({ status: 'locked', locked: result.locked, busy: false })
    else if (result.reason === 'pin-required') setSession({ status: 'need-pin', error: null, busy: false })
    else setSession({ status: 'need-pin', error: result.message, busy: false })
  }, [])

  useEffect(() => {
    let cancelled = false
    const start = async () => {
      const resumed = await controlService.resume()
      const result = resumed?.ok ? resumed : await controlService.login({ deviceName })
      if (!cancelled) apply(result)
    }
    void start()
    return () => {
      cancelled = true
    }
  }, [apply, deviceName])

  const loginWithPin = useCallback(
    async (pin: string) => {
      lastPin.current = pin
      setSession({ status: 'need-pin', error: null, busy: true })
      apply(await controlService.login({ pin, deviceName }))
    },
    [apply, deviceName],
  )

  const retry = useCallback(async () => {
    setSession((s) => (s.status === 'locked' ? { ...s, busy: true } : { status: 'checking' }))
    apply(await controlService.login({ pin: lastPin.current, deviceName }))
  }, [apply, deviceName])

  const takeover = useCallback(async () => {
    setSession((s) => (s.status === 'locked' ? { ...s, busy: true } : s))
    apply(await controlService.takeover(deviceName))
  }, [apply, deviceName])

  const logout = useCallback(async () => {
    await controlService.logout()
    setSession({ status: 'logged-out' })
  }, [])

  const onRevoked = useCallback((reason: RevokeReason) => {
    setSession(reason === 'shutdown' ? { status: 'shutdown' } : { status: 'revoked', reason })
  }, [])

  const markShutdown = useCallback(() => setSession({ status: 'shutdown' }), [])

  return { session, deviceName, loginWithPin, retry, takeover, logout, onRevoked, markShutdown }
}
