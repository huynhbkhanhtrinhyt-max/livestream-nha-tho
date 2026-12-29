import type { BackdropView, LyricsState, MediaStage, MediaView, StudioAudio } from '@shared/protocol'
import { IdlePicture } from '@/components/idle/IdlePicture'
import { OverlayStage } from '@/components/overlay/OverlayStage'
import { useShownSlide } from '@/hooks/useShownSlide'
import { USE_MOCK } from '@/services/serviceFactory'

export interface OfflinePreviewProps {
  lyrics: LyricsState
  media: MediaView[]
  stage: MediaStage
  audio: StudioAudio[]
  /** Máy chính: bật loa của video thì nghe được tiếng ở đây. Máy khác luôn im, khỏi vọng. */
  isMainPc: boolean
}

function viewOf({ url, kind, loop, play }: MediaView): BackdropView | null {
  if (!url) return null
  const atMs = play?.totalMs && play.leftMs !== null ? play.totalMs - play.leftMs : 0
  return { url, kind, loop, atMs, running: play?.state === 'playing' }
}

/**
 * Khung Xem live lúc chưa mở OBS (Daniel chốt 29/12): slide đang chiếu trên máy chính, tắt slide thì hiện ảnh / video đang chọn. Video vẫn chạy phía sau
 * slide như trên máy chiếu. Nhận slide qua mạng thì vẽ lời / ảnh slide của máy đang chọn.
 */
export function OfflinePreview({ lyrics, media, stage, audio, isMainPc }: OfflinePreviewProps) {
  const slide = useShownSlide(lyrics)
  const chosen = media.find((item) => item.id === stage.chosen)
  const view = chosen && viewOf(chosen)
  const sound = audio.find((entry) => entry.name === chosen?.name)
  const fromNetwork = lyrics.source === 'network' ? lyrics.display : null

  return (
    <div className="absolute inset-0 bg-black">
      {view && <IdlePicture view={view} muted={!isMainPc || (sound?.muted ?? true)} volumeDb={sound?.volumeDb} />}
      {slide?.kind === 'picture' && (
        <div className="absolute inset-0 bg-black">{slide.src && <img src={slide.src} alt="Slide đang chiếu" className="size-full object-contain" />}</div>
      )}
      {slide?.kind === 'text' && (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-900 p-[4cqw]">
          <p className="line-clamp-6 text-center text-[4.4cqw] leading-tight font-semibold whitespace-pre-line text-white">{slide.text}</p>
        </div>
      )}
      <OverlayStage display={fromNetwork} mock={USE_MOCK} className="absolute inset-0" />
      {!slide && !view && !fromNetwork && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-6 text-center text-sm text-zinc-400">
          <p className="font-medium text-zinc-200">{lyrics.source === 'hdmi' ? 'Mở OBS để xem hình từ dây HDMI' : 'Chưa chiếu slide nào'}</p>
          <p>Bấm [Ảnh / video] bên dưới để chọn hình hiện khi tắt slide.</p>
        </div>
      )}
      <span className="absolute top-2 left-2 rounded bg-black/75 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">XEM TRƯỚC · CHƯA MỞ OBS</span>
    </div>
  )
}
