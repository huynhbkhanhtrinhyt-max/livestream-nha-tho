import { useState } from 'react'
import { Plus, Smartphone } from 'lucide-react'
import { MAX_CAMERAS, type CameraView } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { CameraRow } from './CameraRow'

/**
 * Điện thoại làm camera (Daniel chốt 18/12): mỗi điện thoại 1 link https riêng (kèm mã QR). Điện thoại gửi hình về,
 * máy live tự thêm nguồn "Điện thoại N (camera)" (đang ẩn) vào cảnh đang phát (Daniel chốt 22/12, không tạo cảnh riêng):
 * bấm nút nguồn đó trong "Nguồn trong cảnh" để chiếu.
 */
export function CameraDialog({ cameras }: { cameras: CameraView[] }) {
  const [open, setOpen] = useState(false)
  const { busy, run } = useRunAction()
  const sending = cameras.filter((c) => c.publishing).length

  return (
    <>
      <Button variant="outline" className="h-10" onClick={() => setOpen(true)}>
        <Smartphone /> Điện thoại làm camera{cameras.length > 0 ? ` (${sending}/${cameras.length})` : ''}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92svh] grid-cols-[minmax(0,1fr)] overflow-x-hidden overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Điện thoại làm camera</DialogTitle>
            <DialogDescription>
              Điện thoại cùng wifi nhà thờ quét mã QR (hoặc mở link). Lần đầu báo "Kết nối không riêng tư" thì bấm Nâng cao →
              Tiếp tục. Rồi bấm BẮT ĐẦU GỬI HÌNH trên điện thoại. Điện thoại mới thêm nằm trong "Nguồn trong cảnh" của cảnh
              đang phát (đang ẩn): bấm nút "Điện thoại N (camera)" để chiếu.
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
