import { PictureInPicture2 } from 'lucide-react'
import type { CameraWindow, CameraWindowPatch } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { WindowPlacement } from '../projector/WindowPlacement'
import { ACTION, HEADING } from './compact'

/**
 * Slide đang chiếu Toàn màn hình thì camera / video bị che: hàng này cho hình đang chiếu hiện thành cửa sổ nhỏ đè lên slide (Daniel chốt 30/12). Nằm ngay
 * dưới khung Xem live, chỉ có lúc slide toàn màn hình. Lần nào cũng bắt đầu ở Tắt; slide thôi toàn màn hình thì hình tự to lại.
 */
export function CameraWindowRow({ window: { available, on, corner, size } }: { window: CameraWindow }) {
  const { busy, run } = useRunAction()
  if (!available) return null
  const change = (patch: CameraWindowPatch, done?: string) => void run('camera-window', () => controlService.setCameraWindow(patch), done)
  const disabled = busy !== null

  return (
    <section className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 px-3 py-2">
      <div className="min-w-0 flex-1 basis-52">
        <p className={cn(HEADING, 'flex items-center gap-1.5')}>
          <PictureInPicture2 className="size-4 shrink-0" /> Cửa sổ nhỏ camera / video
        </p>
        <p className="text-[13px] leading-snug text-muted-foreground desk:text-xs">
          {on ? 'Đang hiện ở góc slide. Bấm tên nguồn khác để đổi hình.' : 'Slide đang toàn màn hình nên hình bị che.'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1" role="group" aria-label="Cửa sổ nhỏ camera / video">
          <Button variant={on ? 'outline' : 'default'} className={ACTION} aria-pressed={!on} disabled={disabled} onClick={() => on && change({ on: false }, 'Đã tắt cửa sổ nhỏ')}>
            Tắt
          </Button>
          <Button variant={on ? 'default' : 'outline'} className={ACTION} aria-pressed={on} disabled={disabled} onClick={() => !on && change({ on: true }, 'Đang hiện cửa sổ nhỏ trên slide')}>
            Bật
          </Button>
        </div>
        {on && <WindowPlacement settings={{ corner, size }} disabled={disabled} onChange={change} className={ACTION} />}
      </div>
    </section>
  )
}
