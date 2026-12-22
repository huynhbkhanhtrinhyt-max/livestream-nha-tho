import { LIVE_CHROME_SOURCE, type CameraView } from '@shared/protocol'
import { CameraDialog } from '../studio/CameraDialog'
import { LiveChromeButton } from './LiveChromeButton'

/**
 * Thêm nguồn cho buổi live (Daniel chốt 22/12): [Mở Chrome cho live] cạnh [Điện thoại làm camera], ngay dưới "Nguồn trong
 * cảnh" của thẻ Xem live (máy tính). Nguồn mới luôn thêm ở dạng ẩn: bấm nút nguồn đó ở trên để chiếu.
 */
export function AddSourceButtons({ cameras, obsReady }: { cameras: CameraView[]; obsReady: boolean }) {
  return (
    <div className="space-y-2 rounded-md bg-muted/40 p-3">
      <div className="flex flex-wrap gap-2">
        {obsReady && <LiveChromeButton />}
        <CameraDialog cameras={cameras} />
      </div>
      <p className="text-sm text-muted-foreground">
        Nguồn mới thêm nằm ở "Nguồn trong cảnh" (đang ẩn): bấm nút nguồn đó để chiếu.
        {obsReady && ` Chiếu YouTube: chọn video trong Chrome xong mới bấm nút "${LIVE_CHROME_SOURCE}", đừng thu nhỏ cửa sổ Chrome.`}
      </p>
    </div>
  )
}
