import type { CameraView, MediaView, ObsSources } from '@shared/protocol'
import { AddMediaButton } from '../media/AddMediaButton'
import { UsedMedia } from '../media/UsedMedia'
import { CameraDialog } from '../studio/CameraDialog'
import { LiveChromeButton } from './LiveChromeButton'

/**
 * Thêm nguồn cho buổi live (Daniel chốt 22/12): [Mở Chrome cho live] cạnh [Điện thoại làm camera], ngay dưới "Nguồn trong
 * cảnh" của thẻ Xem live (máy tính). Chrome và điện thoại thêm ở dạng ẩn: bấm nút nguồn đó ở trên để chiếu; ảnh / video thì
 * chiếu luôn khi chưa phát sóng (26/12).
 * Câu Note rút gọn: Daniel chốt 24/12. Từ 26/12 có nút thứ 3 [Ảnh / video] đứng đầu + mục "Đã dùng" (file của buổi trước).
 */
export function AddSourceButtons({ cameras, media, sources, obsReady }: { cameras: CameraView[]; media: MediaView[]; sources: ObsSources; obsReady: boolean }) {
  return (
    <div className="space-y-2 rounded-md bg-muted/40 p-3">
      <div className="flex flex-wrap gap-2">
        <AddMediaButton />
        {obsReady && <LiveChromeButton />}
        <CameraDialog cameras={cameras} />
      </div>
      <p className="text-[13px] leading-snug text-muted-foreground italic">
        Note: Bấm tên nguồn ở trên để chiếu.{obsReady && ' Đừng thu nhỏ "Mở Chrome cho live".'}
      </p>
      <UsedMedia media={media} sources={sources} obsReady={obsReady} />
    </div>
  )
}
