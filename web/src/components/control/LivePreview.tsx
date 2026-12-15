import { useRef, useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import type { Ticker } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { TickerOverlay } from '@/components/viewer/TickerOverlay'
import { VideoStage } from '@/components/viewer/VideoStage'
import { USE_MOCK } from '@/services/serviceFactory'

/** Khung "Xem live": người vận hành thấy đúng những gì TV đang chiếu (kể cả chữ chạy). */
export function LivePreview({ online, ticker }: { online: boolean; ticker: Ticker | null }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(true)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Xem live</CardTitle>
        <CardDescription>Giống hệt những gì TV các tầng đang chiếu</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" onClick={() => setMuted((m) => !m)}>
            {muted ? <VolumeX /> : <Volume2 />}
            {muted ? 'Bật tiếng' : 'Tắt tiếng'}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="@container relative aspect-video overflow-hidden rounded-lg bg-black">
          {online ? (
            <VideoStage videoRef={videoRef} mock={USE_MOCK} playing muted={muted} />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-zinc-400">
              Chưa phát sóng
            </div>
          )}
          <TickerOverlay ticker={ticker} compact />
        </div>
        {!muted && <p className="text-xs text-amber-600">Đeo tai nghe để tránh tiếng vọng trong phòng</p>}
      </CardContent>
    </Card>
  )
}
