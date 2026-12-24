import { useCallback, useEffect, useRef, useState } from 'react'
import { describeMediaError, describeSendError, NEED_HTTPS_MESSAGE } from '@/lib/cameraErrors'
import { MUTED_GRACE_MS, reopenDelayMs, RETRY_MS, trackProblem, whipRetryMs } from '@/lib/cameraRecovery'
import { cameraConstraint, type CameraChoice } from '@/lib/cameraLenses'
import { availableQualities, availableRates, QUALITY_LEVELS, readFrameSize, scaleSize, sendSettings, type FrameRate, type Quality } from '@/lib/cameraQuality'
import { applySendSettings, startWhip, type WhipSession } from '@/lib/whipPublisher'
import { useSendStats } from './useSendStats'

export type SendState = 'idle' | 'connecting' | 'sending' | 'retrying' | 'reopening'

const HAS_CAMERA_API = Boolean(navigator.mediaDevices?.getUserMedia)

export interface CameraSenderOptions {
  /** Camera sau / trước, hoặc 1 ống kính cụ thể. */
  camera: CameraChoice
  quality: Quality
  /** Số hình/giây muốn quay. */
  rate: FrameRate
  withAudio: boolean
  /** Mức nét tối đa người vận hành cho phép: thu nhỏ ngay lúc gửi, không mở lại camera nên hình đang lên sóng không ngắt. */
  maxQuality?: Quality | null
  /** Máy chính báo link đã bị xoá: thôi gửi, không thử lại. */
  linkGone?: boolean
}

/**
 * Mở camera (xem trước) và gửi hình tới máy chính khi `wantSend`. Mất kết nối thì tự thử lại mỗi 3 giây.
 * Camera bị hệ điều hành tắt (khoá màn hình, cuộc gọi, chuyển ứng dụng) thì quay lại trang là tự mở lại + gửi lại.
 */
export function useCameraSender(token: string, { camera, quality, rate, withAudio, maxQuality = null, linkGone = false }: CameraSenderOptions) {
  const [stream, setStream] = useState<MediaStream | null>(null)
  /** Các mức nét camera đang mở quay được (mỗi camera trước/sau một khác). */
  const [qualities, setQualities] = useState<Quality[]>(() => availableQualities(null))
  const [rates, setRates] = useState<FrameRate[]>(() => availableRates(null))
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [wantSend, setWantSend] = useState(false)
  const [state, setState] = useState<SendState>('idle')
  const [sendError, setSendError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  /** Tăng = mở lại camera (track đã chết). */
  const [reopen, setReopen] = useState(0)
  const sessionRef = useRef<WhipSession | null>(null)
  const lastOpenRef = useRef(0)
  const maxQualityRef = useRef(maxQuality)
  const { network, sentSize } = useSendStats(sessionRef, state === 'sending')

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
          // `zoom: true`: xin quyền chỉnh zoom (trình duyệt không biết thì bỏ qua).
          video: { ...cameraConstraint(camera), ...ideal(QUALITY_LEVELS[quality]), frameRate: { ideal: rate }, zoom: true } as MediaTrackConstraints,
          audio: withAudio,
        })
        if (cancelled) {
          next.getTracks().forEach((track) => track.stop())
          return
        }
        opened = next
        next.getTracks().forEach((track) => track.addEventListener('ended', onEnded))
        const limits = next.getVideoTracks()[0]?.getCapabilities?.() ?? null
        setQualities(availableQualities(limits))
        setRates(availableRates(limits))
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
  }, [camera, quality, rate, withAudio, reopen])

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
        const session = await startWhip(`/whip/${encodeURIComponent(token)}`, stream, () => retry(RETRY_MS), sendSettings(readFrameSize(stream), quality, maxQualityRef.current))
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

  // Người vận hành giảm / mở lại độ nét: đổi ngay trên đường đang gửi.
  useEffect(() => {
    maxQualityRef.current = maxQuality
    const pc = sessionRef.current?.pc
    if (state === 'sending' && pc) void applySendSettings(pc, sendSettings(readFrameSize(stream), quality, maxQuality))
  }, [state, stream, quality, maxQuality])

  const start = useCallback(() => setWantSend(true), [])
  const stop = useCallback(() => {
    setWantSend(false)
    setSendError(null)
  }, [])

  const sendOn = wantSend && !linkGone
  const active = sendOn && stream !== null
  // Đang gửi mà camera đang được mở lại (khoá màn hình xong, đổi camera/độ nét).
  const reopening = sendOn && stream === null && mediaError === null
  const size = readFrameSize(stream)
  return {
    stream,
    qualities,
    rates,
    /** Cỡ hình + số hình/giây thật (điện thoại có thể cho thấp hơn mức đã chọn; bị giới hạn thì là cỡ sau khi thu nhỏ). */
    size: size && scaleSize(size, sendSettings(size, quality, maxQuality).scaleDown),
    /** Cỡ hình đang gửi thật (máy / mạng đuối thì trình duyệt tự thu nhỏ). */
    sentSize: active ? sentSize : null,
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
