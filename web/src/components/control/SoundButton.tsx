import { useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import type { StudioState } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { useStudioFeed } from '@/hooks/useStudioFeed'
import { EchoWarning, MuteToggle } from './MuteToggle'
import { AudioMixer } from './studio/AudioMixer'

interface Props {
  /** Khung xem trên máy này đang tắt tiếng. */
  muted: boolean
  onToggleMute: () => void
  studio: StudioState
  obsReady: boolean
}

/**
 * Nút loa (Daniel chốt 22/12, thay nút Bật tiếng và tab Phòng phát): hình loa cho biết khung xem đang tắt hay bật tiếng;
 * bấm mở bảng nổi gồm "Nghe trên máy này" + bàn âm thanh OBS. Mức tiếng chỉ chạy khi bảng đang mở (không tốn OBS).
 */
export function SoundButton({ muted, onToggleMute, studio, obsReady }: Props) {
  const [open, setOpen] = useState(false)
  const { levels } = useStudioFeed(open)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" className="size-10 desk:size-8" aria-label={muted ? 'Âm thanh (đang tắt tiếng)' : 'Âm thanh (đang nghe)'}>
          {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
        </Button>
      </PopoverTrigger>
      {/* Cao tối đa = chỗ trống thật còn lại (Radix tính, chừa mép 8px): điện thoại thấp vẫn thấy hết, cuộn trong bảng. */}
      <PopoverContent
        align="end"
        collisionPadding={8}
        className="max-h-(--radix-popover-content-available-height) w-[min(92vw,26rem)] space-y-3 overflow-y-auto"
      >
        <p className="font-semibold">Âm thanh</p>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm">Nghe trên máy này</span>
            <MuteToggle muted={muted} onToggle={onToggleMute} />
          </div>
          <EchoWarning />
        </div>
        <Separator />
        <AudioMixer studio={studio} levels={levels} obsReady={obsReady} />
      </PopoverContent>
    </Popover>
  )
}
