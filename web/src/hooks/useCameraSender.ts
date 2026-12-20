import { useCallback, useEffect, useRef, useState } from 'react'
import { describeMediaError, describeSendError, NEED_HTTPS_MESSAGE } from '@/lib/cameraErrors'
import { MUTED_GRACE_MS, reopenDelayMs, RETRY_MS, trackProblem, whipRetryMs } from '@/lib/cameraRecovery'
import { rateNetwork, readRttMs, startWhip, type NetworkQuality, type WhipSession } from '@/lib/whipPublisher'

export type Facing = 'environment' | 'user'
export type Quality = '720' | '1080'
export type SendState = 'idle' | 'connecting' | 'sending' | 'retrying' | 'reopening'

const HAS_CAMERA_API = Boolean(navigator.mediaDevices?.getUserMedia)
const BITRATE: Record<Quality, number> = { '720': 2_500_000, '1080': 5_000_000 }
const SIZE: Record<Quality, { width: number; height: number }> = { '720': { width: 1280, height: 720 }, '1080': { width: 1920, height: 1080 } }

export interface CameraSenderOptions {
  facing: Facing
  quality: Quality
  withAudio: boolean
  /** Máy chính báo link đã bị xoá: thôi gửi, không thử lại. */
  linkGone?: boolean
}

/**
 * Mở camera (xem trước) và gửi hình tới máy chính khi `wantSend`. Mất kết nối thì tự thử lại mỗi 3 giây.
 * Camera bị hệ điều hành tắt (khoá màn hình, cuộc gọi, chuyển ứng dụng) thì quay lại trang là tự mở lại + gửi lại.
 */
export function useCameraSender(token: string, { facing, quality, withAudio, linkGone = false }: CameraSenderOptions) {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [wantSend, setWantSend] = useState(false)
  const [state, setState] = useState<SendState>('idle')
  const [sendError, setSendError] = useState<string | null>(null)
  const [network, setNetwork] = useState<NetworkQuality>('good')
  const [attempt, setAttempt] = useState(0)
  /** Tăng = mở lại camera (track đã chết). */
  const [reopen, setReopen] = useState(0)
  const sessionRef = useRef<WhipSession | null>(null)
  const lastOpenRef = useRef(0)

  useEffect(() => {
    if (!HAS_CAMERA_API) return
    let cancelled = false
    let failed = false
    let opened: MediaStream | null = null
    let reopenTimer: ReturnType<typeof setTimeout> | undefined
    const reopenIfBroken = (graceMs: number) => {
      clearTimeout(reopenTimer)
      reopenTimer = setTimeout(
        () => {
          // Đang ẩn (khoá màn hình) thì mở camera sẽ lỗi: chờ quay lại trang (visibilitychange).
          if (cancelled || !opened || document.visibilityState !== 'visible') return
          if (trackProblem(opened.getTracks())) setReopen((n) => n + 1)
        },
        Math.max(graceMs, reopenDelayMs(lastOpenRef.current, Date.now())),
      )
    }
    const onEnded = () => reopenIfBroken(0)
    const onVisible = () => {
      if (cancelled || document.visibilityState !== 'visible') return
      // Lần mở trước lỗi (camera đang bận…): quay lại trang thì thử mở lại.
      if (failed) {
        setReopen((n) => n + 1)
        return
      }
      const problem = opened ? trackProblem(opened.getTracks()) : null
      if (problem) reopenIfBroken(problem === 'muted' ? MUTED_GRACE_MS : 0)
    }
    document.addEventListener('visibilitychange', onVisible)
    const open = async () => {
      lastOpenRef.current = Date.now()
      try {
        const next = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, ...ideal(SIZE[quality]), frameRate: { ideal: 30 } },
          audio: withAudio,
        })
        if (cancelled) {
          next.getTracks().forEach((track) => track.stop())
          return
        }
        opened = next
        next.getTracks().forEach((track) => track.addEventListener('ended', onEnded))
        setStream(next)
        setMediaError(null)
      } catch (error) {
        failed = true
        if (!cancelled) setMediaError(describeMediaError(error))
      }
    }
    void open()
    return () => {
      cancelled = true
      clearTimeout(reopenTimer)
      document.removeEventListener('visibilitychange', onVisible)
      opened?.getTracks().forEach((track) => {
        track.removeEventListener('ended', onEnded)
        track.stop()
      })
      // Không để luồng đã tắt lại được dùng (đổi camera/độ nét lỗi thì nút gửi phải khoá).
      setStream(null)
    }
  }, [facing, quality, withAudio, reopen])

  useEffect(() => {
    if (!wantSend || !stream || linkGone) return
    let cancelled = false
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    const retry = (delayMs: number) => {
      if (cancelled) return
      setState('retrying')
      retryTimer = setTimeout(() => setAttempt((n) => n + 1), delayMs)
    }
    const connect = async () => {
      setState('connecting')
      try {
        const session = await startWhip(`/whip/${encodeURIComponent(token)}`, stream, () => retry(RETRY_MS), {
          maxBitrate: BITRATE[quality],
        })
        if (cancelled) {
          session.stop()
          return
        }
        sessionRef.current = session
        setSendError(null)
        setState('sending')
      } catch (error) {
        if (cancelled) return
        setSendError(describeSendError(error))
        retry(whipRetryMs(error))
      }
    }
    void connect()
    return () => {
      cancelled = true
      clearTimeout(retryTimer)
      sessionRef.current?.stop()
      sessionRef.current = null
    }
  }, [wantSend, stream, token, quality, attempt, linkGone])

  useEffect(() => {
    if (state !== 'sending') return
    const timer = setInterval(async () => {
      const pc = sessionRef.current?.pc
      if (pc) setNetwork(rateNetwork(await readRttMs(pc).catch(() => null)))
    }, 3000)
    return () => clearInterval(timer)
  }, [state])

  const start = useCallback(() => setWantSend(true), [])
  const stop = useCallback(() => {
    setWantSend(false)
    setSendError(null)
  }, [])

  const sendOn = wantSend && !linkGone
  const active = sendOn && stream !== null
  // Đang gửi mà camera đang được mở lại (khoá màn hình xong, đổi camera/độ nét).
  const reopening = sendOn && stream === null && mediaError === null
  return {
    stream,
    mediaError: HAS_CAMERA_API ? mediaError : NEED_HTTPS_MESSAGE,
    wantSend: sendOn,
    state: active ? state : reopening ? 'reopening' : 'idle',
    sendError,
    network,
    start,
    stop,
  }
}

function ideal({ width, height }: { width: number; height: number }) {
  return { width: { ideal: width }, height: { ideal: height } }
}
