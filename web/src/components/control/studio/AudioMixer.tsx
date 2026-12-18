import { SlidersHorizontal } from 'lucide-react'
import type { StudioState } from '@shared/protocol'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { LiveLevel } from '@/hooks/useStudioFeed'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { AudioStrip } from './AudioStrip'

interface Props {
  studio: StudioState
  levels: Record<string, LiveLevel>
  obsReady: boolean
}

/** Bàn âm thanh của Phòng phát (Daniel chốt 18/12): mọi nguồn tiếng trong OBS, kéo âm lượng + tắt tiếng. */
export function AudioMixer({ studio, levels, obsReady }: Props) {
  const { busy, run } = useRunAction()

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <SlidersHorizontal className="size-5" /> Âm thanh
        </CardTitle>
        <CardDescription>Tiếng lên TV và Facebook/YouTube. Đỉnh nên ở vùng vàng, không chạm đỏ.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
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
              disabled={busy !== null}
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
      </CardContent>
    </Card>
  )
}
