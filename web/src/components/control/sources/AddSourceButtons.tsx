import type { CameraView, MediaStage, MediaView, ObsSources } from '@shared/protocol'
import { AddMediaButton } from '../media/AddMediaButton'
import { UsedMedia } from '../media/UsedMedia'
import { CameraDialog } from '../studio/CameraDialog'
import { AddCameraButton } from './AddCameraButton'
import { SMALL_NOTE } from './compact'
import { LiveChromeButton } from './LiveChromeButton'

/**
 * Thêm nguồn cho buổi live (Daniel chốt 22/12): [Mở Chrome cho live] cạnh [Điện thoại làm camera], ngay dưới "Nguồn trong
 * cảnh" của thẻ Xem live (máy tính). Chrome và điện thoại thêm ở dạng ẩn: bấm nút nguồn đó ở trên để chiếu; ảnh / video thì
 * chiếu luôn khi chưa phát sóng (26/12).
 * [Camera] (29/12): camera USB hoặc card thu cắm vào máy chính. Câu Note rút gọn: Daniel chốt 24/12. Từ 26/12 có nút thứ 3 [Ảnh / video] đứng đầu + mục "Đã dùng" (file của buổi trước).
 */
export function AddSourceButtons({ cameras, media, stage, sources, obsReady }: { cameras: CameraView[]; media: MediaView[]; stage: MediaStage; sources: ObsSources; obsReady: boolean }) {
  return (
    <div className="space-y-2 rounded-md bg-muted/40 p-3 desk:p-2.5">
      <div className="flex flex-wrap gap-2 desk:gap-1.5">
        <AddMediaButton />
        {obsReady && <AddCameraButton />}
        {obsReady && <LiveChromeButton />}
        <CameraDialog cameras={cameras} />
      </div>
      <p className={SMALL_NOTE}>
        {obsReady ? 'Note: Bấm tên nguồn ở trên để chiếu. Đừng thu nhỏ cửa sổ Chrome cho live.' : 'Note: Ảnh / video là hình nền, lời và slide nằm trên. Mở OBS xong thì tự vào cảnh.'}
      </p>
      <UsedMedia media={media} sources={sources} stage={stage} />
    </div>
  )
}
