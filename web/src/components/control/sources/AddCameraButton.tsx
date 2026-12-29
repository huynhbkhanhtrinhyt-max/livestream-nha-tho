import { useState } from 'react'
import { Camera, Check, LoaderCircle, Plus, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import type { UsbDevice } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { toastError } from '@/lib/toastError'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { ACTION } from './compact'

/**
 * Nút [Camera] (Daniel chốt 29/12): thêm camera USB hoặc card thu HDMI đang cắm vào máy chính, không phải vào OBS. Chưa phát thì chiếu luôn, đang phát
 * thì để ẩn. Thêm xong hàng của nó có nút bật / tắt và ✕. Chỉ hiện khi OBS sẵn sàng (danh sách camera hỏi qua OBS).
 */
export function AddCameraButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false)
  /** null = đang tìm. */
  const [devices, setDevices] = useState<UsbDevice[] | null>(null)
  const [adding, setAdding] = useState<string | null>(null)

  const find = async () => {
    setDevices(null)
    try {
      setDevices(await controlService.findUsbCameras())
    } catch (error) {
      setOpen(false)
      toastError(error)
    }
  }
  const add = async ({ id }: UsbDevice) => {
    setAdding(id)
    try {
      const { name, shown } = await controlService.addUsbCamera(id)
      setOpen(false)
      toast.success(shown ? `Đang chiếu camera "${name}".` : `Đã thêm camera "${name}", đang ẩn. Bấm tên nó để chiếu.`)
    } catch (error) {
      toastError(error)
    } finally {
      setAdding(null)
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) void find()
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline" className={cn(ACTION, className)}>
          <Camera /> Camera
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={8} className="w-[min(92vw,21rem)] space-y-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold">Camera cắm vào máy chính</p>
          <Button variant="ghost" className={ACTION} disabled={devices === null || adding !== null} onClick={() => void find()}>
            <RefreshCw /> Tìm lại
          </Button>
        </div>
        {devices === null && (
          <p className="flex items-center gap-2 py-1.5 text-sm text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" /> Đang tìm camera…
          </p>
        )}
        {devices?.length === 0 && <p className="py-1.5 text-sm text-muted-foreground">Chưa thấy camera nào. Cắm camera USB hoặc card thu HDMI vào máy chính rồi bấm Tìm lại.</p>}
        {devices?.map((device) => (
          <div key={device.id} className="flex items-center gap-2 text-sm">
            <span className="line-clamp-2 min-w-0 flex-1 wrap-anywhere">{device.name}</span>
            {device.usedBy ? (
              <span className="flex h-8 shrink-0 items-center gap-1 text-xs text-muted-foreground" title={`Tên trong danh sách nguồn: ${device.usedBy}`}>
                <Check className="size-3.5" /> Đã có
              </span>
            ) : (
              <Button variant="outline" className={ACTION} disabled={adding !== null} onClick={() => void add(device)}>
                {adding === device.id ? <LoaderCircle className="animate-spin" /> : <Plus />} {adding === device.id ? 'Đang mở…' : 'Thêm'}
              </Button>
            )}
          </div>
        ))}
      </PopoverContent>
    </Popover>
  )
}
