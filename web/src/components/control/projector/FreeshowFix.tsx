import { LoaderCircle, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'

/** Chỗ phần mềm sửa trong FreeShow, để người vận hành biết và tự đổi lại được (Daniel yêu cầu 26/12). Tên nút theo FreeShow 1.6.8. */
const FREESHOW_PLACE = 'Chỗ được đổi trong FreeShow: bấm chuột phải vào nút Present (góc trên bên phải) → Choose screen (Chọn màn hình) → Can\'t find the display? → Position (Vị trí).'

/**
 * Máy 1 màn hình (Daniel chốt 26/12): FreeShow báo "Could not show output window on current display" và không chiếu. Bấm 1 lần là phần mềm
 * đặt cửa sổ chiếu của nó ra ngoài màn hình, từ đó bấm nút chiếu là lên live luôn, không che màn hình máy.
 */
export function FreeshowFix() {
  const { busy, run } = useRunAction()
  const done = 'Đã chỉnh xong. Chờ FreeShow mở lại xong rồi bấm nút Present (Ctrl + O).'

  return (
    <div className="space-y-1.5">
      <Button className="h-11" disabled={busy !== null} onClick={() => void run('fix', () => controlService.fixFreeshow(), done)}>
        {busy ? <LoaderCircle className="animate-spin" /> : <Wrench />} {busy ? 'Đang chỉnh FreeShow…' : 'Chỉnh giúp FreeShow'}
      </Button>
      <div className="text-[13px] leading-snug text-muted-foreground italic">
        <p className="font-medium">Note:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>FreeShow tự lưu, đóng rồi mở lại, khoảng 10 giây. Sau đó slide lên thẳng live, không che màn hình này.</li>
          <li>{FREESHOW_PLACE} Phần mềm đổi ô X thành 10000 (đặt cửa sổ chiếu ra ngoài màn hình), không đổi gì khác.</li>
          <li>Có máy chiếu thì đừng bấm: bấm phím Windows + P → Extend (Mở rộng).</li>
        </ul>
      </div>
    </div>
  )
}
