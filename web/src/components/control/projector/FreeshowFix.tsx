import { useState } from 'react'
import { ChevronDown, LoaderCircle, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'

/** Chỗ phần mềm sửa trong FreeShow, để người vận hành biết và tự đổi lại được (Daniel yêu cầu 26/12). Tên nút theo FreeShow 1.6.8. */
const FREESHOW_PLACE = 'Chỗ được đổi trong FreeShow: bấm chuột phải vào nút Present (góc trên bên phải) → Choose screen (Chọn màn hình) → Can\'t find the display? → Position (Vị trí).'

/**
 * Máy 1 màn hình (Daniel chốt 26/12): FreeShow báo "Could not show output window on current display" và không chiếu. Bấm 1 lần là phần mềm
 * đặt cửa sổ chiếu của nó ra ngoài màn hình, từ đó bấm nút chiếu là lên live luôn, không che màn hình máy. Note thu gọn, bấm mới mở.
 */
export function FreeshowFix() {
  const { busy, run } = useRunAction()
  const [open, setOpen] = useState(false)
  const done = 'Đã chỉnh xong. Chờ FreeShow mở lại xong rồi bấm nút Present (Ctrl + O).'

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Button className="h-10" disabled={busy !== null} onClick={() => void run('fix', () => controlService.fixFreeshow(), done)}>
          {busy ? <LoaderCircle className="animate-spin" /> : <Wrench />} {busy ? 'Đang chỉnh FreeShow…' : 'Chỉnh giúp FreeShow'}
        </Button>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="h-10 px-3 text-muted-foreground italic">
            Note: nút này đổi gì? <ChevronDown className={cn('transition-transform', open && 'rotate-180')} />
          </Button>
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className="text-[13px] leading-snug text-muted-foreground italic">
        <ul className="list-disc space-y-1 pl-5">
          <li>FreeShow tự lưu, đóng rồi mở lại, khoảng 10 giây. Sau đó slide lên thẳng live, không che màn hình này.</li>
          <li>{FREESHOW_PLACE} Phần mềm đổi ô X thành 10000 (đặt cửa sổ chiếu ra ngoài màn hình), không đổi gì khác.</li>
          <li>Có máy chiếu thì đừng bấm: bấm phím Windows + P → Extend (Mở rộng).</li>
        </ul>
      </CollapsibleContent>
    </Collapsible>
  )
}
