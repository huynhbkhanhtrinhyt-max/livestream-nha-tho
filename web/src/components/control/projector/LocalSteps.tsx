import { HelpStep, ModeGuide } from './HelpStep'

/** Hướng dẫn kiểu "Máy này": máy chính vừa chiếu slide vừa phát live (Daniel chốt 25/12); không có máy chiếu vẫn dùng được (26/12). */
export function LocalSteps() {
  return (
    <ol className="space-y-3">
      <HelpStep n={1} title="Có máy chiếu thì cắm vào máy chính">
        <p>Bấm phím Windows + P → Extend (Mở rộng). Cửa sổ Live Nhà Thờ để ở màn hình máy, slide ở máy chiếu.</p>
        <p>Không có máy chiếu: slide vẫn lên live. PowerPoint che kín màn hình thì bấm Alt + Tab để quay lại cửa sổ này.</p>
      </HelpStep>
      <HelpStep n={2} title="Chọn bài rồi bấm chiếu">
        <p>PowerPoint: chép các file vào thư mục Documents\Powerpoint, không cần mở PowerPoint. Bấm nút thư mục ở bảng slide để mở hoặc đổi chỗ. Muốn đúng thứ tự chương trình thì đặt số ở đầu tên file: 1, 2, 3…</p>
        <p>Slide hiện sai màn hình: mở PowerPoint, vào tab Slide Show (Trình chiếu) → Monitor (Màn hình) chọn máy chiếu.</p>
        <p>FreeShow: bấm nút FreeShow ở bảng slide rồi chọn bài, không cần mở FreeShow. Soạn bài thì mở FreeShow như thường, lưu xong là bảng slide thấy.</p>
        <p>Kinh Thánh, đồng hồ, video AVI / WMV: chỉ FreeShow chiếu được, phải mở FreeShow rồi bấm nút Present góc trên bên phải (Ctrl + O).</p>
        <p>
          Thẻ này báo FreeShow chưa cho chuyển slide, hoặc FreeShow báo “Could not show output window”: bấm Chỉnh giúp FreeShow, chỉ 1 lần. Muốn đổi lại chỗ chiếu: bấm chuột phải nút Present → Choose screen (Chọn màn hình) → chọn màn hình.
        </p>
      </HelpStep>
      <HelpStep n={3} title="Chọn cách hiện lên hình">
        <ModeGuide />
        <p>Qua slide: bấm ô slide, hoặc bấm phím ← → trên bàn phím.</p>
        <p>Slide chỉ lên hình khi đang trình chiếu. Thoát trình chiếu là tự ẩn.</p>
        <p>Lời tự động: máy chiếu cũng đổi thành ảnh / video + lời, không còn slide gốc.</p>
        <p>Chưa mở OBS: máy chiếu hiện giống hệt khung Xem live, nên đang để Tắt thì máy chiếu không có slide.</p>
        <p>Có máy chiếu: lúc đang phát, đừng kéo cửa sổ khác sang đó, người xem live cũng thấy.</p>
      </HelpStep>
    </ol>
  )
}
