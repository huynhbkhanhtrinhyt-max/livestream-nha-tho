import { useState, type ReactNode } from 'react'
import type { CameraView, ObsSources, ObsState, StreamStats, Ticker } from '@shared/protocol'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EchoWarning, MuteToggle } from './MuteToggle'
import { PreviewVideo } from './PreviewVideo'
import { LiveChromeButton } from './sources/LiveChromeButton'
import { SourceButtons } from './sources/SourceButtons'
import { StreamConnectionNote } from './StreamConnectionNote'

interface Props {
  obs: ObsState
  stream: StreamStats
  ticker: Ticker | null
  /** Nguồn của cảnh đang phát (bấm 1 nguồn = chỉ chiếu nguồn đó). */
  sources: ObsSources
  /** Điện thoại làm camera (tình trạng hiện trên nút nguồn của nó). */
  cameras: CameraView[]
  /** Nút đổi cảnh, đặt ngay dưới hình. */
  children?: ReactNode
}

/**
 * Thẻ "Xem live" trên máy tính: người vận hành thấy đúng những gì TV đang chiếu (kể cả chữ chạy), đổi cảnh, chọn nguồn
 * trong cảnh, mở Chrome cho YouTube.
 */
export function LivePreview({ obs, stream, ticker, sources, cameras, children }: Props) {
  const [muted, setMuted] = useState(true)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Xem live</CardTitle>
        <CardDescription>Giống hệt những gì TV các tầng đang chiếu</CardDescription>
        <CardAction>
          <MuteToggle muted={muted} onToggle={() => setMuted((m) => !m)} />
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          {/* Laptop màn thấp: thu nhỏ khung để thấy luôn nút đổi cảnh và danh sách thiết bị mà không cần cuộn */}
          <PreviewVideo
            online={stream.online}
            ticker={ticker}
            muted={muted}
            obsReady={obs.status === 'ready'}
            className="mx-auto lg:max-w-[calc(36svh*16/9)]"
          />
          <StreamConnectionNote obs={obs} stream={stream} />
          {!muted && <EchoWarning />}
        </div>
        {children}
        <SourceButtons status={obs.status} sources={sources} cameras={cameras} />
        {obs.status === 'ready' && <LiveChromeButton />}
      </CardContent>
    </Card>
  )
}
