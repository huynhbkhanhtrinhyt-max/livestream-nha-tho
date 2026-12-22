import { SlidersHorizontal } from 'lucide-react'
import type { StudioState } from '@shared/protocol'
import type { LiveLevel } from '@/hooks/useStudioFeed'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { AudioStrip } from './AudioStrip'

interface Props {
  studio: StudioState
  levels: Record<string, LiveLevel>
  obsReady: boolean
}

/**
 * Bàn âm thanh (Daniel chốt 18/12): mọi nguồn tiếng trong OBS, kéo âm lượng + tắt tiếng. Từ 22/12 nằm trong bảng nổi
 * của nút loa (SoundButton), tab Phòng phát đã bỏ.
 */
export function AudioMixer({ studio, levels, obsReady }: Props) {
  const { run } = useRunAction()

  return (
    <section className="space-y-3">
      <div className="space-y-0.5">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <SlidersHorizontal className="size-4" /> Tiếng lên sóng
        </h3>
        <p className="text-xs text-muted-foreground">Tiếng lên TV và Facebook/YouTube. Đỉnh nên ở vùng vàng, không chạm đỏ.</p>
      </div>
      {!obsReady ? (
        <p className="text-sm text-muted-foreground">Mở OBS để xem và chỉnh âm thanh.</p>
      ) : studio.audio.length === 0 ? (
        <p className="text-sm text-muted-foreground">OBS chưa có nguồn tiếng nào (nhờ người kỹ thuật thêm bàn mixer).</p>
      ) : (
        studio.audio.map((audio) => (
          <AudioStrip
            key={audio.name}
            audio={audio}
            level={levels[audio.name]}
            onChange={(patch) =>
              run(
                `audio-${audio.name}`,
                async () => void (await controlService.setAudio(audio.name, patch)),
                patch.muted === undefined ? undefined : patch.muted ? `Đã tắt tiếng ${audio.name}` : `Đã mở tiếng ${audio.name}`,
              )
            }
          />
        ))
      )}
    </section>
  )
}
