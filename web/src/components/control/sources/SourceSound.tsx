import { useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import type { StudioAudio } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useStudioFeed } from '@/hooks/useStudioFeed'
import { toastError } from '@/lib/toastError'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { AudioStrip } from '../studio/AudioStrip'
import { TOOL } from './compact'

interface Props {
  audio: StudioAudio
  /** Nguồn này đang chiếu: đang ẩn thì OBS không phát tiếng của nó. */
  visible: boolean
  obsReady: boolean
  isPhone: boolean
}

/** Vì sao đang bật mà chưa nghe gì. */
function describeQuiet({ visible, obsReady, isPhone }: Omit<Props, 'audio'>): string {
  if (!visible) return 'Nguồn này đang ẩn nên chưa phát tiếng. Bấm tên nó để chiếu.'
  if (!obsReady) return 'Chưa mở OBS: tiếng chỉ nghe ở máy chính. Mở OBS xong thì tiếng này vào live luôn.'
  if (isPhone) return 'Chưa nghe gì thì bật "Gửi kèm tiếng" trên điện thoại đó.'
  return ''
}

/**
 * Nút loa trên hàng nguồn (Daniel chốt 29/12): video thêm vào và điện thoại làm camera, mới thêm thì tắt tiếng. Bấm mở bảng nhỏ: bật / tắt tiếng,
 * kéo âm lượng, thanh đo mức. Cùng 1 chỗ chỉnh với bàn âm thanh ở nút loa của thẻ. Chưa mở OBS cũng dùng được.
 */
export function SourceSound({ audio, visible, obsReady, isPhone }: Props) {
  const [open, setOpen] = useState(false)
  const { levels } = useStudioFeed(open && obsReady)
  const note = audio.muted ? '' : describeQuiet({ visible, obsReady, isPhone })

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className={cn(TOOL, 'shrink-0', audio.muted ? 'text-muted-foreground' : 'border-green-600 text-green-700 hover:text-green-700 dark:text-green-400')}
          aria-label={`Tiếng của ${audio.name}: ${audio.muted ? 'đang tắt' : 'đang bật'}`}
          title={audio.muted ? 'Đang tắt tiếng, bấm để bật' : 'Đang có tiếng, bấm để chỉnh'}
        >
          {audio.muted ? <VolumeX /> : <Volume2 />}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={8} className="w-[min(92vw,22rem)] space-y-2">
        <AudioStrip
          audio={audio}
          level={levels[audio.name]}
          title="Tiếng của nguồn này"
          quiet
          onChange={async (patch) => {
            try {
              await controlService.setAudio(audio.name, patch)
            } catch (error) {
              toastError(error)
            }
          }}
        />
        {note && <p className="text-[13px] leading-snug text-muted-foreground">{note}</p>}
      </PopoverContent>
    </Popover>
  )
}
