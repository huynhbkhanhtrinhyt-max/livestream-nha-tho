import { useCallback, useEffect, useRef, useState } from 'react'
import { describeMediaError, describeSendError, NEED_HTTPS_MESSAGE } from '@/lib/cameraErrors'
import { rateNetwork, readRttMs, startWhip, type NetworkQuality, type WhipSession } from '@/lib/whipPublisher'

export type Facing = 'environment' | 'user'
export type Quality = '720' | '1080'
export type SendState = 'idle' | 'connecting' | 'sending' | 'retrying'

const HAS_CAMERA_API = Boolean(navigator.mediaDevices?.getUserMedia)
const RETRY_MS = 3000
const BITRATE: Record<Quality, number> = { '720': 2_500_000, '1080': 5_000_000 }
const SIZE: Record<Quality, { width: number; height: number }> = { '720': { width: 1280, height: 720 }, '1080': { width: 1920, height: 1080 } }

export interface CameraSenderOptions {
  facing: Facing
  quality: Quality
  withAudio: boolean
}

/** Mở camera (xem trước) và gửi hình tới máy chính khi `wantSend`. Mất kết nối thì tự thử lại mỗi 3 giây. */
export function useCameraSender(token: string, { facing, quality, withAudio }: CameraSenderOptions) {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [wantSend, setWantSend] = useState(false)
  const [state, setState] = useState<SendState>('idle')
  const [sendError, setSendError] = useState<string | null>(null)
  const [network, setNetwork] = useState<NetworkQuality>('good')
  const [attempt, setAttempt] = useState(0)
  const sessionRef = useRef<WhipSession | null>(null)

  useEffect(() => {
    if (!HAS_CAMERA_API) return
    let cancelled = false
    let opened: MediaStream | null = null
    const open = async () => {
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
        setStream(next)
        setMediaError(null)
      } catch (error) {
        if (!cancelled) setMediaError(describeMediaError(error))
      }
    }
    void open()
    return () => {
      cancelled = true
      opened?.getTracks().forEach((track) => track.stop())
    }
  }, [facing, quality, withAudio])

  useEffect(() => {
    if (!wantSend || !stream) return
    let cancelled = false
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    const retry = () => {
      if (cancelled) return
      setState('retrying')
      retryTimer = setTimeout(() => setAttempt((n) => n + 1), RETRY_MS)
    }
    const connect = async () => {
      setState('connecting')
      try {
        const session = await startWhip(`/whip/${encodeURIComponent(token)}`, stream, retry, { maxBitrate: BITRATE[quality] })
        if (cancelled) {
          session.stop()
          return
        }
        sessionRef.current = session
        setSendError(null)
        setState('sending')
      } catch (error) {
        setSendError(describeSendError(error))
        retry()
      }
    }
    void connect()
    return () => {
      cancelled = true
      clearTimeout(retryTimer)
      sessionRef.current?.stop()
      sessionRef.current = null
    }
  }, [wantSend, stream, token, quality, attempt])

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

  const active = wantSend && stream !== null
  return {
    stream,
    mediaError: HAS_CAMERA_API ? mediaError : NEED_HTTPS_MESSAGE,
    wantSend,
    state: active ? state : 'idle',
    sendError,
    network,
    start,
    stop,
  }
}

function ideal({ width, height }: { width: number; height: number }) {
  return { width: { ideal: width }, height: { ideal: height } }
}
