// Các bước của hướng dẫn "chỉ vào từng nút" cho người mới (Daniel chốt 23/12): đúng thứ tự làm việc trong 1 buổi live, chữ ít
// và đơn giản cho người không rành máy. `targets` là giá trị `data-guide` của chỗ được chiếu sáng.
import type { MobileTab } from '../MobileTabBar'

export interface GuideStep {
  title: string
  text: string
  targets: string[]
  /** Trên điện thoại: mở tab này trước rồi mới chỉ. */
  tab: MobileTab
}

export function guideSteps(isMainPc: boolean): GuideStep[] {
  return [
    { title: 'Chờ OBS mở xong', text: 'Chờ tới khi dòng này ghi "OBS đã sẵn sàng".', targets: ['status'], tab: 'broadcast' },
    { title: 'Chọn hình', text: 'Nhìn khung hình. Muốn đổi hình thì bấm nút bên dưới.', targets: ['picture', 'scenes'], tab: 'broadcast' },
    { title: 'Bắt đầu phát', text: 'Hình đúng rồi thì bấm nút này. TV sẽ có hình.', targets: ['start'], tab: 'broadcast' },
    { title: 'Mở trên TV', text: 'Trên TV, mở link này. Rồi bấm XEM LIVE.', targets: ['link'], tab: 'devices' },
    { title: 'Hiện lời bài hát', text: 'Bấm chọn máy chiếu lời. Rồi bấm "Lời tự động".', targets: ['lyrics'], tab: 'ticker' },
    { title: 'Nhắn chữ lên TV', text: 'Gõ chữ vào ô. Rồi bấm HIỆN CHỮ.', targets: ['ticker'], tab: 'ticker' },
    isMainPc
      ? { title: 'Xong lễ', text: 'Bấm DỪNG PHÁT ở nút lớn. Rồi bấm nút ☰ này, chọn "Tắt hệ thống live".', targets: ['menu'], tab: 'broadcast' }
      : { title: 'Xong lễ', text: 'Bấm DỪNG PHÁT ở nút này. Rồi nhờ người ở máy chính tắt hệ thống.', targets: ['start'], tab: 'broadcast' },
  ]
}
