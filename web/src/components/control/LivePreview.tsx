import { useState, type ReactNode } from 'react'
import type { LyricsDelay, ObsSources, ObsState, StreamStats, StudioState, Ticker } from '@shared/protocol'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { LyricsDelayNote } from './LyricsDelayNote'
import { EchoWarning } from './MuteToggle'
import { PreviewVideo } from './PreviewVideo'
import { SoundButton } from './SoundButton'
import { AddSourceButtons } from './sources/AddSourceButtons'
import { SourceButtons } from './sources/SourceButtons'
import { StreamConnectionNote } from './StreamConnectionNote'

interface Props {
  obs: ObsState
  stream: StreamStats
  ticker: Ticker | null
  /** Lời từ FreeShow về chậm + lý do. */
  lyricsDelay: LyricsDelay | null
  /** Nguồn của cảnh đang phát (bấm 1 nguồn = chỉ chiếu nguồn đó). */
  sources: ObsSources
  /** Bàn âm thanh, điện thoại làm camera. */
  studio: StudioState
  /** Máy chính: đang phát vẫn xem hình thẳng từ OBS, gần như không trễ (xem PreviewVideo). */
  isMainPc: boolean
  /** Nút đổi cảnh, đặt ngay dưới hình. */
  children?: ReactNode
}

/**
 * Thẻ "Xem live" trên máy tính: người vận hành thấy đúng những gì TV đang chiếu (kể cả chữ chạy), đổi cảnh,
 * chọn nguồn trong cảnh, mở Chrome cho YouTube, điện thoại làm camera; nút loa = nghe thử + bàn âm thanh (Daniel
 * chốt 22/12: bỏ tab Phòng phát, mọi thứ về thẻ này).
 */
export function LivePreview({ obs, stream, ticker, lyricsDelay, sources, studio, isMainPc, children }: Props) {
  const [muted, setMuted] = useState(true)
  const obsReady = obs.status === 'ready'

  return (
    <Card>
      <CardHeader>
        <CardTitle>Xem live</CardTitle>
        <CardDescription>
          {stream.online ? 'Giống hệt những gì TV các tầng đang chiếu' : 'Chưa phát: TV đang ở màn chờ, hình này chỉ máy điều khiển thấy'}
        </CardDescription>
        <CardAction>
          <SoundButton muted={muted} onToggleMute={() => setMuted((m) => !m)} studio={studio} obsReady={obsReady} />
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          {/* Laptop màn thấp: thu nhỏ khung để thấy luôn nút đổi cảnh và danh sách thiết bị mà không cần cuộn */}
          <PreviewVideo
            online={stream.online}
            ticker={ticker}
            muted={muted}
            obsReady={obsReady}
            realtime={isMainPc}
            className="mx-auto lg:max-w-[calc(36svh*16/9)]"
          />
          <StreamConnectionNote obs={obs} stream={stream} />
          <LyricsDelayNote delay={lyricsDelay} online={stream.online} />
          {!muted && <EchoWarning />}
        </div>
        {children}
        <SourceButtons status={obs.status} sources={sources} cameras={studio.cameras} />
        <AddSourceButtons cameras={studio.cameras} obsReady={obsReady} />
      </CardContent>
    </Card>
  )
}
