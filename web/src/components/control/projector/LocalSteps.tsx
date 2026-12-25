import { HelpStep, ModeGuide } from './HelpStep'

/** Hướng dẫn kiểu "Máy này": máy chính vừa chiếu slide vừa phát live (Daniel chốt 25/12). */
export function LocalSteps() {
  return (
    <ol className="space-y-3">
      <HelpStep n={1} title="Cắm máy chiếu vào máy chính">
        <p>Bấm phím Windows + P → Extend (Mở rộng). Cửa sổ Live Nhà Thờ để ở màn hình máy, slide ở máy chiếu.</p>
        <p>Đừng chọn Duplicate (Nhân bản): slide sẽ che mất cửa sổ này.</p>
      </HelpStep>
      <HelpStep n={2} title="Mở slide trên máy chính">
        <p>PowerPoint: tab Slide Show (Trình chiếu) → Monitor (Màn hình) chọn máy chiếu, bỏ dấu tick Use Presenter View (Dùng Chế độ xem Diễn giả) → bấm F5.</p>
        <p>FreeShow: chọn màn hình xuất là máy chiếu rồi chiếu như bình thường. Muốn dùng nút ◀ ▶ ở đây: Settings (Cài đặt) → Connection (Kết nối) → bật API, chỉ làm 1 lần.</p>
      </HelpStep>
      <HelpStep n={3} title="Chọn cách hiện lên hình">
        <ModeGuide />
        <p>Slide chỉ lên hình khi đang trình chiếu. Thoát trình chiếu là tự ẩn.</p>
        <p>Lúc đang phát, đừng kéo cửa sổ khác sang máy chiếu: người xem live cũng thấy.</p>
      </HelpStep>
    </ol>
  )
}
