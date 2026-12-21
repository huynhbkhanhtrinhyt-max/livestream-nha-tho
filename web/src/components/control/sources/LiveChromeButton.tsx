import { MonitorPlay } from 'lucide-react'
import { toast } from 'sonner'
import { LIVE_CHROME_SOURCE } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { liveChromeMessage } from './liveChromeMessage'

/**
 * Chiếu YouTube (Daniel chốt 21/12 + 22/12): Chrome thường tự ngừng vẽ khi bị trang điều khiển che nên OBS chụp được hình
 * đứng/đen. Nút này mở 1 cửa sổ Chrome riêng trên máy chính đã tắt chế độ đó, và tự thêm nguồn chụp cửa sổ đó (đang ẩn)
 * vào cảnh đang phát: không phải vào OBS thêm tay.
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
    <div className="flex flex-col gap-2 rounded-md bg-muted/40 p-3 sm:flex-row sm:items-center">
      <p className="flex-1 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">Chiếu YouTube:</span> bấm nút này, máy tự thêm nguồn "{LIVE_CHROME_SOURCE}"
        (đang ẩn) vào cảnh đang phát. Chọn video xong, bấm nút "{LIVE_CHROME_SOURCE}" ở trên để chiếu. Đừng thu nhỏ cửa sổ Chrome.
      </p>
      <Button variant="outline" className="h-10" disabled={busy !== null} onClick={open}>
        <MonitorPlay /> Mở Chrome cho live
      </Button>
    </div>
  )
}
