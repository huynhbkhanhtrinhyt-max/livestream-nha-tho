import { useEffect, useRef, type RefObject } from 'react'
import { goLive } from '@/lib/player/catchUp'

/** `signal` đổi = người vận hành bấm "Về hiện tại" cho máy này: nhảy ngay trong trình phát, không nhảy được thì `restart` (nối lại). */
export function useGoLive(videoRef: RefObject<HTMLVideoElement | null>, signal: number, restart: () => void): void {
  const seen = useRef(signal)
  useEffect(() => {
    if (seen.current === signal) return
    seen.current = signal
    if (videoRef.current && !goLive(videoRef.current)) restart()
  }, [signal, restart, videoRef])
}
