import { Music, Pause, Play, Square } from 'lucide-react'
import type { FreeshowMusic } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'

/** Nhạc đang phát qua FreeShow (Daniel chốt 29/12): luôn nằm dưới bảng slide, đang xem PowerPoint hay bài hát cũng tắt được ngay. Không phát thì không hiện. */
export function MusicBar({ music }: { music: FreeshowMusic }) {
  const { busy, run } = useRunAction()
  const { name, paused } = music

  return (
    <div className="flex items-center gap-2 rounded-md border bg-muted/40 py-1 pr-1 pl-3" role="group" aria-label="Nhạc đang phát">
      <Music className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate text-sm font-medium" title={name}>
        {name}
        {paused && <span className="font-normal text-muted-foreground"> · đang tạm dừng</span>}
      </span>
      <Button variant="ghost" size="icon-sm" className="max-md:size-10" disabled={busy !== null} aria-label={paused ? 'Phát tiếp' : 'Tạm dừng nhạc'} title={paused ? 'Phát tiếp' : 'Tạm dừng'} onClick={() => void run('music', () => controlService.controlFreeshowAudio(paused ? 'resume' : 'pause'))}>
        {paused ? <Play /> : <Pause />}
      </Button>
      <Button variant="outline" size="sm" className="max-md:h-10" disabled={busy !== null} onClick={() => void run('music', () => controlService.controlFreeshowAudio('stop'))}>
        <Square /> Tắt nhạc
      </Button>
    </div>
  )
}
