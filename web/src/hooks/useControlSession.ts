import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { guessDeviceName } from '@/lib/detectDevice'
import { shouldReenter } from '@/lib/sessionReentry'
import { controlService } from '@/services/serviceFactory'
import type { LoginResult, RevokeReason } from '@/services/types'

export type SessionState =
  | { status: 'checking' }
  | { status: 'need-pin'; error: string | null; busy: boolean }
  /** Chưa nối được máy chính (hệ thống chưa bật, mất wifi): không phải lỗi PIN, tự thử lại. */
  | { status: 'offline' }
  | { status: 'ready'; deviceName: string; isMainPc: boolean; sessionId: string }
  | { status: 'revoked'; reason: RevokeReason }
  | { status: 'logged-out' }
  | { status: 'shutdown' }

const OFFLINE_RETRY_MS = 3_000

/** Đăng nhập trang điều khiển: máy chính vào thẳng, máy khác nhập PIN; nhiều máy cùng điều khiển được. */
export function useControlSession() {
  const deviceName = useMemo(() => guessDeviceName(navigator.userAgent), [])
  const [session, setSession] = useState<SessionState>({ status: 'checking' })
  const lastPin = useRef<string | undefined>(undefined)

  const apply = useCallback((result: LoginResult, askingPin = false) => {
    if (result.ok) {
      setSession({ status: 'ready', deviceName: result.deviceName, isMainPc: result.isMainPc, sessionId: result.sessionId })
    } else if (result.reason === 'pin-required') setSession({ status: 'need-pin', error: null, busy: false })
    else if (result.reason === 'error' && !askingPin) setSession({ status: 'offline' })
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
      apply(await controlService.login({ pin, deviceName }), true)
    },
    [apply, deviceName],
  )

  const retry = useCallback(async () => {
    setSession({ status: 'checking' })
    apply(await controlService.login({ pin: lastPin.current, deviceName }))
  }, [apply, deviceName])

  const offline = session.status === 'offline'
  useEffect(() => {
    if (!offline) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const again = async () => {
      const result = await controlService.login({ pin: lastPin.current, deviceName })
      if (cancelled) return
      if (!result.ok && result.reason === 'error') timer = setTimeout(() => void again(), OFFLINE_RETRY_MS)
      else apply(result)
    }
    timer = setTimeout(() => void again(), OFFLINE_RETRY_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [offline, apply, deviceName])

  const logout = useCallback(async () => {
    await controlService.logout()
    setSession({ status: 'logged-out' })
  }, [])

  const reenteredAt = useRef<number | null>(null)
  const onRevoked = useCallback(
    (reason: RevokeReason) => {
      if (reason === 'shutdown') return setSession({ status: 'shutdown' })
      const now = performance.now()
      if (!shouldReenter(reason, reenteredAt.current, now)) return setSession({ status: 'revoked', reason })
      reenteredAt.current = now
      void retry()
    },
    [retry],
  )

  const markShutdown = useCallback(() => setSession({ status: 'shutdown' }), [])

  return { session, deviceName, loginWithPin, retry, logout, onRevoked, markShutdown }
}
