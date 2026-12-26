import { HelpStep, ModeGuide } from './HelpStep'

/** Hướng dẫn kiểu "Máy này": máy chính vừa chiếu slide vừa phát live (Daniel chốt 25/12); không có máy chiếu vẫn dùng được (26/12). */
export function LocalSteps() {
  return (
    <ol className="space-y-3">
      <HelpStep n={1} title="Có máy chiếu thì cắm vào máy chính">
        <p>Bấm phím Windows + P → Extend (Mở rộng). Cửa sổ Live Nhà Thờ để ở màn hình máy, slide ở máy chiếu.</p>
        <p>Không có máy chiếu: slide vẫn lên live. PowerPoint che kín màn hình thì bấm Alt + Tab để quay lại cửa sổ này.</p>
      </HelpStep>
      <HelpStep n={2} title="Mở slide trên máy chính">
        <p>PowerPoint: bấm F5. Có máy chiếu thì trước đó vào tab Slide Show (Trình chiếu) → Monitor (Màn hình) chọn máy chiếu, bỏ dấu tick Use Presenter View (Dùng Chế độ xem Diễn giả).</p>
        <p>FreeShow: bấm nút Present góc trên bên phải (Ctrl + O) rồi chọn slide.</p>
        <p>
          Thẻ này báo FreeShow chưa cho chuyển slide, hoặc FreeShow báo “Could not show output window”: bấm Chỉnh giúp FreeShow, chỉ 1 lần. Muốn đổi lại chỗ chiếu: bấm chuột phải nút Present → Choose screen (Chọn màn hình) → chọn màn hình.
        </p>
      </HelpStep>
      <HelpStep n={3} title="Chọn cách hiện lên hình">
        <ModeGuide />
        <p>Qua slide: bấm ô slide, hoặc bấm phím ← → trên bàn phím.</p>
        <p>Slide chỉ lên hình khi đang trình chiếu. Thoát trình chiếu là tự ẩn.</p>
        <p>Có máy chiếu: lúc đang phát, đừng kéo cửa sổ khác sang đó, người xem live cũng thấy.</p>
      </HelpStep>
    </ol>
  )
}
