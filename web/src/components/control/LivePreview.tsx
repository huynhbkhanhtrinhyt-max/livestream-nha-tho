import { useState, type ReactNode } from 'react'
import type { CameraWindow, LyricsDelay, LyricsState, MediaStage, MediaView, ObsSources, ObsState, StreamStats, StudioState, Ticker } from '@shared/protocol'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { CopyButton } from './CopyButton'
import { LyricsDelayNote } from './LyricsDelayNote'
import { EchoWarning } from './MuteToggle'
import { PreviewVideo } from './PreviewVideo'
import { SoundButton } from './SoundButton'
import { AddSourceButtons } from './sources/AddSourceButtons'
import { CameraWindowRow } from './sources/CameraWindowRow'
import { PreviewSources } from './sources/PreviewSources'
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
  cameraWindow: CameraWindow
  /** Ảnh / video đã thêm vào live. */
  media: MediaView[]
  /** Chưa mở OBS: ảnh / video đã để sẵn + cái đang chọn; slide đang chiếu lấy từ `lyrics`. */
  stage: MediaStage
  lyrics: LyricsState
  /** Bàn âm thanh, điện thoại làm camera. */
  studio: StudioState
  /** Máy chính: đang phát vẫn xem hình thẳng từ OBS, gần như không trễ (xem PreviewVideo). */
  isMainPc: boolean
  /** Link máy live (http://IP): ghép thành link điều khiển bằng điện thoại. */
  lanUrl: string
  /** Nút đổi cảnh, đặt ngay dưới hình. */
  children?: ReactNode
}

/**
 * Thẻ "Xem live" trên máy tính: người vận hành thấy đúng những gì TV đang chiếu (kể cả chữ chạy), đổi cảnh,
 * chọn nguồn trong cảnh, mở Chrome cho YouTube, điện thoại làm camera; nút loa = nghe thử + bàn âm thanh (Daniel
 * chốt 22/12: bỏ tab Phòng phát, mọi thứ về thẻ này). Dưới tiêu đề: câu nói hình này là gì (chữ thường), rồi Note in nghiêng có link
 * điều khiển bằng điện thoại (Daniel chốt 25/12).
 */
export function LivePreview({ obs, stream, ticker, lyricsDelay, sources, cameraWindow, media, stage, lyrics, studio, isMainPc, lanUrl, children }: Props) {
  const [muted, setMuted] = useState(true)
  const obsReady = obs.status === 'ready'
  const controlUrl = lanUrl && `${lanUrl}/dieu-khien`

  return (
    <Card className="desk:gap-4 desk:py-4">
      <CardHeader className="desk:gap-1 desk:px-5">
        <CardTitle>Xem live</CardTitle>
        <CardDescription className="space-y-1 desk:space-y-0.5 desk:text-[13px]">
          <p>
            {stream.online ? 'Giống hệt những gì TV các tầng đang chiếu.' : 'Chưa phát, TV đang ở màn chờ. Hình này chỉ máy điều khiển thấy.'}
          </p>
          {controlUrl && (
            <div className="flex flex-wrap items-center gap-x-2 text-[13px] leading-snug italic desk:text-xs">
              Note: Điều khiển bằng điện thoại (cùng wifi, cần mã PIN) qua link:
              <span className="break-all">{controlUrl}</span>
              <CopyButton text={controlUrl} small className="not-italic" />
            </div>
          )}
        </CardDescription>
        <CardAction>
          <SoundButton muted={muted} onToggleMute={() => setMuted((m) => !m)} studio={studio} obsReady={obsReady} />
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4 desk:space-y-3 desk:px-5">
        <div className="space-y-2">
          {/* Laptop màn thấp: thu nhỏ khung để thấy luôn nút đổi cảnh mà không cần cuộn. Kéo cột này rộng ra thì hình to theo (SplitColumns). */}
          <PreviewVideo
            online={stream.online}
            ticker={ticker}
            muted={muted}
            obsReady={obsReady}
            realtime={isMainPc}
            offline={{ lyrics, media, stage, audio: studio.audio, isMainPc }}
            className="mx-auto lg:max-w-[calc(var(--preview-h,36svh)*16/9)]"
          />
          <StreamConnectionNote obs={obs} stream={stream} />
          <LyricsDelayNote delay={lyricsDelay} online={stream.online} />
          {!muted && <EchoWarning />}
        </div>
        <CameraWindowRow window={cameraWindow} />
        {children}
        {obsReady ? (
          <SourceButtons status={obs.status} sources={sources} small={cameraWindow.on} cameras={studio.cameras} media={media} audio={studio.audio} />
        ) : (
          <PreviewSources lyrics={lyrics} media={media} stage={stage} audio={studio.audio} />
        )}
        <AddSourceButtons cameras={studio.cameras} media={media} stage={stage} sources={sources} obsReady={obsReady} />
      </CardContent>
    </Card>
  )
}
