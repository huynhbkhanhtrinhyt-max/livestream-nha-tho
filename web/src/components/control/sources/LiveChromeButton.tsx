import { MonitorPlay } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { liveChromeMessage } from './liveChromeMessage'

/**
 * Chiếu YouTube (Daniel chốt 21/12 + 22/12): Chrome thường tự ngừng vẽ khi bị trang điều khiển che nên OBS chụp được hình
 * đứng/đen. Nút này mở 1 cửa sổ Chrome riêng trên máy chính đã tắt chế độ đó, và tự thêm nguồn chụp cửa sổ đó (đang ẩn)
 * vào cảnh đang phát: không phải vào OBS thêm tay. Câu hướng dẫn nằm ở AddSourceButtons (cạnh nút điện thoại làm camera).
 */
export function LiveChromeButton() {
  const { busy, run } = useRunAction()

  const open = () =>
    void run('chrome', async () => {
      const result = await controlService.openLiveChrome()
      if (result.source === 'no-obs') toast.warning(liveChromeMessage(result))
      else toast.success(liveChromeMessage(result))
    })

  return (
    <Button variant="outline" className="h-10" disabled={busy !== null} onClick={open}>
      <MonitorPlay /> Mở Chrome cho live
    </Button>
  )
}
