import type { BackdropView, LyricsState, MediaStage, MediaView, StudioAudio } from '@shared/protocol'
import { IdlePicture } from '@/components/idle/IdlePicture'
import { OverlayStage } from '@/components/overlay/OverlayStage'
import { USE_MOCK } from '@/services/serviceFactory'
import { describeEmpty } from './projector/localText'

export interface OfflinePreviewProps {
  lyrics: LyricsState
  media: MediaView[]
  stage: MediaStage
  audio: StudioAudio[]
  /** Máy chính: bật loa của video thì nghe được tiếng ở đây. Máy khác luôn im, khỏi vọng. */
  isMainPc: boolean
}

/** Đang làm bản nhẹ thì ở đây chỉ hiện hình đứng yên: video nặng mà cả khung này lẫn máy chiếu cùng phát là hết CPU (đo 29/12), bản nhẹ làm mãi không xong. */
function viewOf({ url, kind, loop, play, lightening }: MediaView): BackdropView | null {
  if (!url) return null
  if (lightening !== null) return { url, kind, loop, atMs: 0, running: false }
  const atMs = play?.totalMs && play.leftMs !== null ? play.totalMs - play.leftMs : 0
  return { url, kind, loop, atMs, running: play?.state === 'playing' }
}

/**
 * Khung Xem live lúc chưa mở OBS (Daniel chốt 29/12): ảnh / video đang chọn ở dưới, trên là lời, slide nhỏ hoặc nguyên slide theo nút cách hiện, y như lúc có OBS.
 * Kiểu "Máy này" thì máy chiếu cũng hiện đúng như vậy (cùng component với trang /nen-may-chieu). Ảnh slide PowerPoint là ảnh đứng yên.
 */
export function OfflinePreview({ lyrics, media, stage, audio, isMainPc }: OfflinePreviewProps) {
  const chosen = media.find((item) => item.id === stage.chosen)
  const view = chosen && viewOf(chosen)
  const sound = audio.find((entry) => entry.name === chosen?.name)
  const display = lyrics.source === 'hdmi' ? null : lyrics.display
  const empty = !view && !display ? describeEmpty(lyrics) : null

  return (
    <div className="absolute inset-0 bg-black">
      {view && <IdlePicture view={view} muted={!isMainPc || (sound?.muted ?? true)} volumeDb={sound?.volumeDb} />}
      <OverlayStage display={display} mock={USE_MOCK} className="absolute inset-0" />
      {empty && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-6 text-center text-sm text-zinc-400">
          <p className="font-medium text-zinc-200">{empty.title}</p>
          <p>{empty.hint}</p>
        </div>
      )}
      <span className="absolute top-2 left-2 rounded bg-black/75 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">XEM TRƯỚC · CHƯA MỞ OBS</span>
    </div>
  )
}
