import { useState } from 'react'
import { Plus, Smartphone } from 'lucide-react'
import { MAX_CAMERAS, type CameraView } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { ACTION } from '../sources/compact'
import { CameraRow } from './CameraRow'

/**
 * Điện thoại làm camera (Daniel chốt 18/12): mỗi điện thoại 1 link https riêng (kèm mã QR). Điện thoại gửi hình về,
 * máy live tự thêm nguồn "Điện thoại N (camera)" (đang ẩn) vào cảnh đang phát (Daniel chốt 22/12, không tạo cảnh riêng):
 * bấm nút nguồn đó trong "Nguồn trong cảnh" để chiếu. Nút mở hộp này nằm cạnh "Mở Chrome cho live" (máy tính) / dưới
 * "Nguồn trong cảnh" (điện thoại). Tắt hệ thống live là xoá hết điện thoại (Daniel chốt 22/12).
 */
export function CameraDialog({ cameras, className }: { cameras: CameraView[]; className?: string }) {
  const [open, setOpen] = useState(false)
  const { busy, run } = useRunAction()
  const sending = cameras.filter((c) => c.publishing).length

  return (
    <>
      <Button variant="outline" className={cn(ACTION, className)} title="Điện thoại làm camera" onClick={() => setOpen(true)}>
        <Smartphone /> Điện thoại<span className="desk:sr-only"> làm camera</span>
        {cameras.length > 0 ? ` (${sending}/${cameras.length})` : ''}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92svh] grid-cols-[minmax(0,1fr)] overflow-x-hidden overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Điện thoại làm camera</DialogTitle>
            <DialogDescription>
              Điện thoại cùng wifi nhà thờ quét mã QR (hoặc mở link). Lần đầu báo "Kết nối không riêng tư" thì bấm Nâng cao →
              Tiếp tục. Rồi bấm BẮT ĐẦU GỬI HÌNH trên điện thoại. Điện thoại mới thêm nằm trong "Nguồn trong cảnh" của cảnh
              đang phát (đang ẩn): bấm nút "Điện thoại N (camera)" để chiếu. Tắt hệ thống live là xoá hết điện thoại: buổi sau
              bấm Thêm điện thoại và quét mã QR mới.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {cameras.length === 0 && <p className="text-sm text-muted-foreground">Chưa có điện thoại nào. Bấm "Thêm điện thoại".</p>}
            {cameras.map((camera) => (
              <CameraRow
                key={camera.id}
                camera={camera}
                disabled={busy !== null}
                onRemove={() => void run('remove', () => controlService.removeCamera(camera.id), `Đã xoá ${camera.name}`)}
              />
            ))}
            <Button
              className="h-11 w-full"
              disabled={busy !== null || cameras.length >= MAX_CAMERAS}
              onClick={() =>
                void run('add', async () => {
                  await controlService.addCamera()
                }, 'Đã thêm điện thoại. Quét mã QR bằng điện thoại đó.')
              }
            >
              <Plus /> Thêm điện thoại{cameras.length >= MAX_CAMERAS ? ` (tối đa ${MAX_CAMERAS})` : ''}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
