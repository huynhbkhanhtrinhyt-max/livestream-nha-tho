import { useEffect, useState, type RefObject } from 'react'
import type { FrameSize } from '@/lib/cameraQuality'
import { rateNetwork, readRttMs, readSentSize, type NetworkQuality, type WhipSession } from '@/lib/whipPublisher'

const STATS_MS = 3000

/** Điện thoại làm camera đang gửi: mạng tốt / chậm / yếu + cỡ hình gửi thật (máy / mạng đuối thì trình duyệt tự thu nhỏ). */
export function useSendStats(session: RefObject<WhipSession | null>, sending: boolean) {
  const [network, setNetwork] = useState<NetworkQuality>('good')
  const [sentSize, setSentSize] = useState<FrameSize | null>(null)

  useEffect(() => {
    if (!sending) return
    const timer = setInterval(async () => {
      const pc = session.current?.pc
      if (!pc) return
      setNetwork(rateNetwork(await readRttMs(pc).catch(() => null)))
      setSentSize(await readSentSize(pc).catch(() => null))
    }, STATS_MS)
    return () => clearInterval(timer)
  }, [session, sending])

  return { network, sentSize: sending ? sentSize : null }
}
