import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { tvButton, tvSecondary } from '@/components/viewer/tvStyles'
import { VideoStage } from '@/components/viewer/VideoStage'
import { testPlayback, type TestKind } from '@/lib/player/testPlayback'
import { cn } from '@/lib/utils'
import { USE_MOCK } from '@/services/serviceFactory'

export type TestResults = Partial<Record<TestKind, number | null>>

const KINDS: TestKind[] = ['webrtc', 'webrtc-low', 'hls']
const LABEL: Record<TestKind, string> = { webrtc: 'Thử WebRTC', 'webrtc-low': 'Thử bản nhẹ', hls: 'Thử HLS' }
/** Tên trong dòng kết quả; bản nhẹ = 480p qua WebRTC, điện thoại tự xem bản này. */
const RESULT_NAME: Record<TestKind, string> = { webrtc: 'WebRTC', 'webrtc-low': 'Bản nhẹ 480p (điện thoại)', hls: 'HLS' }

/** Thử phát thật trên TV và đo bao lâu thì ra hình. */
export function PlaybackTest({ results, onResult }: { results: TestResults; onResult: (kind: TestKind, ms: number | null) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [testing, setTesting] = useState<TestKind | null>(null)
  const [lastOk, setLastOk] = useState(false)
  const stopLast = useRef<() => void>(() => {})

  // Rời trang: dừng lần thử đang phát.
  useEffect(() => () => stopLast.current(), [])

  const run = async (kind: TestKind) => {
    const video = videoRef.current
    if (!video || testing) return
    stopLast.current()
    setTesting(kind)
    setLastOk(false)
    const { ms, stop } = await testPlayback(kind, video)
    stopLast.current = stop
    setLastOk(ms !== null)
    setTesting(null)
    onResult(kind, ms)
  }

  return (
    <section className="space-y-4">
      <h2 className="text-3xl font-bold">Thử phát</h2>
      <div className="flex flex-wrap gap-4">
        {KINDS.map((kind) => (
          <button key={kind} data-nav className={cn(tvButton, tvSecondary)} disabled={testing !== null} onClick={() => void run(kind)}>
            {testing === kind && <Loader2 className="size-6 animate-spin" />} {LABEL[kind]}
          </button>
        ))}
      </div>
      <ul className="space-y-1 text-2xl">
        {KINDS.filter((kind) => kind in results).map((kind) => {
          const ms = results[kind]
          return (
            <li key={kind} className={ms != null ? 'text-green-400' : 'text-red-400'}>
              {RESULT_NAME[kind]}:{' '}
              {ms != null ? `ra hình sau ${(ms / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} giây ✓` : 'không ra hình ✗'}
            </li>
          )
        })}
      </ul>
      <div className="@container relative aspect-video w-full max-w-xl overflow-hidden rounded-2xl bg-black">
        <VideoStage videoRef={videoRef} mock={USE_MOCK} playing={lastOk} muted />
      </div>
    </section>
  )
}
