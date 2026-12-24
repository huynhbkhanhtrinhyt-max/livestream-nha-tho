import { useCallback, useEffect, useRef, useState } from 'react'
import { DEFAULT_REMOTE_RESOLUTION, REMOTE_BEAT_MS, type RemoteQuality, type RemoteResolution, type RemoteRoute, type RemoteSeat } from '@shared/protocol'
import { STORAGE_KEYS } from '@/config'
import { guessDeviceName } from '@/lib/detectDevice'
import { remoteViewerService } from '@/services/serviceFactory'

/** Hỏi thăm hụt liền chừng này lần (khoảng 12 giây) mới báo mất kết nối. */
const LOST_AFTER = 3
const seatKey = (code: string) => `${STORAGE_KEYS.remoteName}.${code}`

/**
 * Chỗ xem của người ở xa: xin vào → chờ duyệt / xem → bị cho ra. Tải lại trang thì giữ chỗ cũ (mã phiên trong sessionStorage).
 * `online`: nhà thờ đang phát hình.
 */
export function useRemoteSeat(code: string) {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(seatKey(code)))
  const [seat, setSeat] = useState<RemoteSeat | null>(null)
  const [online, setOnline] = useState(false)
  const [resolution, setResolution] = useState<RemoteResolution>(DEFAULT_REMOTE_RESOLUTION)
  const [lost, setLost] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  /** Hình đang mượt hay yếu, đi đường nào: gửi kèm mỗi lần hỏi thăm. */
  const picture = useRef<{ quality: RemoteQuality | null; route: RemoteRoute | null }>({ quality: null, route: null })
  /** Mở lại link, đang dùng mã phiên của lần trước mà chưa biết còn chỗ không. */
  const resuming = useRef(token !== null)

  const leave = useCallback(() => {
    sessionStorage.removeItem(seatKey(code))
    setToken(null)
    setSeat(null)
    setLost(false)
  }, [code])

  /** [Huỷ tham gia]: về ô nhập tên ngay, báo nhà thờ sau. */
  const cancel = () => {
    if (token) void remoteViewerService.leave(code, token)
    leave()
  }

  const join = async (name: string, password: string) => {
    setBusy(true)
    setError(null)
    try {
      const joined = await remoteViewerService.join(code, { name, device: guessDeviceName(navigator.userAgent), password: password || undefined })
      localStorage.setItem(STORAGE_KEYS.remoteName, name)
      sessionStorage.setItem(seatKey(code), joined.token)
      resuming.current = false
      setSeat(joined.seat)
      setToken(joined.token)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Có lỗi, hãy thử lại')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!token) return
    let stopped = false
    let missed = 0
    const beat = async () => {
      const reply = await remoteViewerService.beat(code, token, picture.current)
      if (stopped) return
      missed = reply ? 0 : missed + 1
      setLost(missed >= LOST_AFTER)
      if (!reply) return
      // Phiên lần trước đã hết: vào thẳng ô nhập tên, không báo "đã rời".
      if (resuming.current && reply.seat === 'removed') return leave()
      resuming.current = false
      setSeat(reply.seat)
      setOnline(reply.online)
      setResolution(reply.resolution)
    }
    void beat()
    const timer = setInterval(() => void beat(), REMOTE_BEAT_MS)
    // Mở lại điện thoại: hỏi ngay, khỏi chờ tới lượt.
    const onVisible = () => {
      if (!document.hidden) void beat()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [code, token, leave])

  const report = useCallback((quality: RemoteQuality | null, route: RemoteRoute | null) => void (picture.current = { quality, route }), [])
  return { token, seat: token ? seat : null, online, resolution, lost, error, busy, join, leave, cancel, report }
}
