---
paths:
  - "web/src/**"
---
# Design system

Có **2 loại màn hình** với 2 phong cách khác nhau. Không trộn lẫn.

## A. Trang điều khiển `/dieu-khien` (phong cách shadcn dashboard)

Mẫu tham chiếu: https://ui.shadcn.com/examples/dashboard. Nền **sáng**, base color `zinc`, style `new-york`.

- **Component:** dùng shadcn trong `web/src/components/ui/` (Card, Button, Badge, Input, Textarea, Select, Table, Separator, AlertDialog, Collapsible, Tooltip, Label, ToggleGroup, Sonner). Icon `lucide-react`. Ghép class bằng `cn()` (`@/lib/utils`).
- **Bố cục** (Daniel duyệt 15/12: laptop 1366×768 phải thấy ngay trạng thái, khung Xem live, nút đổi cảnh, link và thiết bị đang xem, không cần cuộn; riêng thẻ Thiết bị xem live: 22/12 Daniel chọn giữ dưới thẻ Thiết bị trình chiếu nên laptop thấp phải cuộn mới thấy, đó là có chủ đích):
  - Từ trên xuống: `SiteHeader` → `BroadcastHero` → lưới `lg:grid-cols-2` gồm **2 cột tự xếp** (Daniel chốt 20/12: thẻ trình chiếu dài không kéo thẻ Xem live cao theo, hết khoảng trống trắng).
  - Cột trái: `LivePreview` (trên desktop khung hình cao tối đa `36svh`; nút loa `SoundButton` ở góc tiêu đề) có `SceneButtons` ngay dưới hình → `SourceButtons` → `sources/AddSourceButtons`, cùng 1 Card (xem mục "Âm thanh, chuyển cảnh, điện thoại làm camera") → `TickerCard` → `StandbyCard` ("Màn chờ trên TV", Daniel chốt 22/12: trên thẻ chỉ có khung xem thử `standby/StandbyPreview` + nút [Sửa màn chờ] + tiến độ chuyển video; hộp `standby/StandbyDialog` có khung xem thử luôn ở trên, dưới là Nền [Chọn ảnh] [Chọn video] + Làm tối nền + Phát tiếng · Logo và từng dòng chữ có ô tick hiện/ẩn · Cỡ chữ · Đồng hồ [Giờ hiện tại] [Đếm ngược] [Ẩn] · Tuyết rơi; [Về mặc định] [Huỷ] [LƯU], bấm LƯU thì TV mới đổi).
  - Cột phải: `ShareLinkCard` (**1 link chung** cho mọi máy + link dự phòng + mã QR nhỏ bên phải, bấm để phóng to, Daniel chốt 19/12) → `LyricsCard` (thẻ **"Thiết bị trình chiếu"**) → `WatchingDevices` (mỗi thiết bị 1 dòng, nút [Kết nối lại] ở góc tiêu đề; 22/12 Daniel thử đưa lên dưới Link rồi đổi lại: Thiết bị trình chiếu ở trên) → `RestreamCard`. `LyricsCard`: nút [Tìm máy FreeShow] ở góc → khung vàng "Thêm vào OBS" ở **đầu thẻ** (chỉ khi OBS từ chối tự thêm lớp, 20/12) → `projector/ProjectorList` (bảng máy: Lên hình · Máy · Phần mềm · Đang chiếu; bấm 1 dòng = đưa máy đó lên hình; máy mất liên lạc có nút ✕ gỡ) → `projector/ProjectorOptions` (cách hiện của máy đang lên hình, **mỗi máy nhớ riêng**: Tắt · Lời tự động · Cửa sổ nhỏ · Toàn màn hình; khi hiện ảnh: [Xoá nền xanh lá]; Cửa sổ nhỏ thêm Vị trí 4 góc + Cỡ Nhỏ/Vừa/Lớn) → câu tình trạng + [Ẩn slide này] (bỏ khung xem trước 19/12). **Mọi hướng dẫn nằm trong dấu ? cạnh tên thẻ** (Daniel chốt 22/12, `projector/ProjectorHelp` trong `HoverHelp`): rê chuột là hiện, điện thoại chạm; nội dung theo từng bước của kiểu nhận slide đang chọn (HDMI 4 bước, mạng 3 bước có nút FreeShow / PowerPoint + link tải). Trên thẻ chỉ còn nút và tình trạng, không thêm câu giải thích.
  - Menu ☰ (`SiteHeader`): danh sách máy đang điều khiển (máy chính bấm 1 máy → "Cho thoát", có hỏi lại) · **Cài đặt** (`settings/SettingsDialog`; cuối hộp có `settings/UpdateSection`: bản đang dùng, chấm đỏ "Có bản mới (n thay đổi)" → nút đỏ CẬP NHẬT HỆ THỐNG LIVE, hỏi lại; máy khác/đang phát thì nút mờ kèm lý do; bấm xong cả trang phủ `UpdatingScreen` tới khi server bật lại, Daniel chốt 19/12) · Thoát · Tắt hệ thống live (chỉ máy chính).
  - Cuối trang: `TechDetails` (Collapsible, mặc định đóng).
  - Máy tính bảng (768–1023px): **1 cột**, hết cột trái rồi tới cột phải.
  - **Điện thoại** (< 768px, `PHONE_QUERY` trong `hooks/useMediaQuery.ts`; Daniel chọn 15/12): `MobileControl` với **4 tab dưới cùng** (`MobileTabBar`), không cuộn dài:
    - **Phát sóng** (`MobileBroadcastTab`): `BroadcastStatus` → `PreviewVideo` → `SceneButtons` (nút loa `SoundButton` ở góc tiêu đề) → `SourceButtons` (nguồn trong cảnh) → `studio/CameraDialog` (nút rộng hết thẻ) → `BroadcastActionButton` (BẮT ĐẦU/DỪNG PHÁT rộng hết thẻ). Chấm đỏ trên icon tab khi đang phát.
    - **Chữ** (`LyricsCard` "Thiết bị trình chiếu" + `TickerCard` + `StandbyCard`) · **FB/YT** (`RestreamCard`, chưa có key thì nút "Dán stream key" mở Cài đặt) · **Thiết bị** (`ShareLinkCard` + `WatchingDevices` + `TechDetails`; huy hiệu xanh = số máy đang xem).
    - Các tab luôn được giữ (chỉ `hidden`) để chữ đang gõ không mất; video xem trước chỉ chạy khi tab Phát sóng đang mở.
- **Trạng thái phát sóng** (`describeBroadcast` trong `components/control/broadcastView.ts`, có test): OBS chưa mở → [Mở OBS] · Đang mở OBS… (vòng xoay, nút khoá) · Không kết nối được OBS + lý do → [Thử kết nối lại] · Chưa phát sóng, OBS đã sẵn sàng → [BẮT ĐẦU PHÁT] · Máy chủ hình chưa chạy (MediaMTX tắt) → khoá BẮT ĐẦU PHÁT, chỉ cách bật lại · Đang kết nối… → sau 12 giây vẫn chưa có hình thì "Máy chủ chưa nhận được hình" · ĐANG PHÁT SÓNG + thời gian + chất lượng. Máy tính dùng `BroadcastHero` (trạng thái + nút cùng 1 thẻ).
- **Nguồn trong cảnh** (Daniel chốt 21/12 "bấm 1 nguồn = chỉ chiếu nó", `components/control/sources/SourceButtons.tsx`): trong thẻ Xem live, dưới `SceneButtons` (điện thoại: tab Phát sóng, dưới nút chọn cảnh). Mỗi nguồn của cảnh đang phát 1 nút (biểu tượng theo loại: camera / cửa sổ / màn hình / trang web / ảnh / video / cảnh lồng; nguồn điện thoại làm camera = biểu tượng điện thoại + dòng nhỏ "Chưa gửi hình" / vàng "Mạng yếu" / đỏ "Ngừng kết nối"), thứ tự như bảng Sources của OBS; nguồn đang hiện viền đỏ dày + "ĐANG HIỆN". Không có lớp tự động và nguồn chỉ có tiếng. OBS chưa sẵn sàng thì ẩn. Nguồn do phần mềm thêm (Chrome cho live, Điện thoại N (camera)) vào đây ở dạng **ẩn** (Daniel chốt 22/12).
- **Thêm nguồn: Chrome + điện thoại** (Daniel chốt 22/12, `sources/AddSourceButtons.tsx`, chỉ máy tính): dưới danh sách nguồn, khung xám có [Mở Chrome cho live] (`sources/LiveChromeButton.tsx`, chỉ khi OBS sẵn sàng) và [Điện thoại làm camera (đang gửi/tổng)] (`studio/CameraDialog`) **cạnh nhau** + câu "Nguồn mới thêm nằm ở "Nguồn trong cảnh" (đang ẩn): bấm nút nguồn đó để chiếu. Chiếu YouTube: chọn video trong Chrome xong mới bấm nút "Chrome cho live", đừng thu nhỏ cửa sổ Chrome." Bấm Mở Chrome xong toast ghi rõ đã thêm vào cảnh nào (`sources/liveChromeMessage.ts`); OBS chưa sẵn sàng thì toast vàng.
- **Xem trước OBS khi chưa phát** (Daniel yêu cầu 22/12): `PreviewVideo` có `obsReady` → chưa phát thì hiện ảnh cảnh đang chọn trong OBS ~1 hình/giây (`hooks/useObsPreview.ts`, `GET /api/obs/preview`) kèm nhãn đen "XEM TRƯỚC · CHƯA PHÁT" góc trên trái; đang phát thì video thật như cũ. Có ở thẻ Xem live và tab Phát sóng (điện thoại).
- **Nhận slide qua HDMI** (Daniel chốt 21/12, `projector/SlideSourceSwitch.tsx` · `HdmiPanel.tsx` · `HdmiLyricsMethod.tsx`): đầu thẻ Thiết bị trình chiếu "Nhận slide qua: [Dây HDMI (OBS)] [Mạng nội bộ]". HDMI: "Hình HDMI trong OBS: [Chọn nguồn OBS ▾]" (Select) → `ProjectorOptions` (cùng nút Tắt · Lời tự động · Cửa sổ nhỏ · Toàn màn hình) → khi Lời tự động: "Lấy chữ bằng: [Chữ qua mạng ▾]" (Select: Chữ qua mạng · Đọc chữ trên hình; "Lọc chữ trắng" bỏ 23/12 vì lộ nền trình chiếu); Chữ qua mạng hiện bảng máy gửi chữ + [Ẩn slide này]; Đọc chữ hiện "Chữ đọc được: …". Mạng nội bộ: thẻ y như trước.
- **Ghi hình**: đã bỏ (Daniel quyết 21/12).
- **Nút:**
  - Hành động chính (BẮT ĐẦU PHÁT / DỪNG PHÁT): `size="lg"`, cao ≥ 56px, chữ in hoa đậm, chiếm cả chiều ngang thẻ trên điện thoại.
  - Nút khác cao ≥ 40px.
- **Màu trạng thái** (luôn kèm chữ, không chỉ dùng màu):
  - Đang phát / LIVE: đỏ `red-600`, chấm tròn nhấp nháy nhẹ.
  - Tốt / đang xem: xanh lá `green-600`.
  - Đang kết nối / Chậm / Đang thử lại: hổ phách `amber-500`.
  - Chưa phát / Tắt / Mất: xám `zinc-400`. Lỗi cần xử lý thì đỏ `red-600` kèm câu hướng dẫn.
- **Hình đang giật do máy chính** (Daniel chốt 23/12, `StreamConnectionNote` + `streamNote.describeLag`): dòng vàng dưới khung Xem live nói rõ vì camera nào / OBS đặt mấy hình/giây, kèm nút [Giảm camera xuống 30] khi do camera USB.
- **Báo mất kết nối / kết nối kém** (Daniel chốt 18/12, `ConnectionNote`): dòng chữ nhỏ có chấm màu, **đỏ = "Mất kết nối" / "Ngừng kết nối"**, **vàng = "Kết nối kém" / "Mạng yếu"**, luôn kèm việc cần làm. Chỉ hiện khi có sự cố, mọi thứ ổn hoặc chưa dùng thì không hiện gì. Có ở: nút nguồn điện thoại làm camera trong "Nguồn trong cảnh" và hộp camera · dưới khung hình live (OBS → máy chủ; mất hình quá 5 giây mới báo) · Thiết bị trình chiếu (máy mất kết nối; không nhận được ảnh slide quá 4 giây) · bàn âm thanh (nguồn ngưng báo mức quá 5 giây) · FB/YT (đang thử lại; internet chậm/mất khi đang phát) · Thiết bị xem live (máy mạng yếu; máy vừa mất kết nối hiện thêm 1 phút, không tính vào số trong tiêu đề).
- **Xác nhận:** Dừng phát, Dừng FB/YT, Tắt hệ thống, Kết nối lại các thiết bị đều dùng `AlertDialog`. Nút xác nhận ghi rõ việc sẽ làm ("Dừng phát"), không ghi "OK".
- **Phản hồi:** mỗi thao tác xong hiện toast `sonner` ngắn ("Đã sao chép", "Đã bắt đầu phát").
- **Chữ:** đời thường, xem mục 8 của `mandatory-rules.md`. Ví dụ đúng: "Đang phát sóng 00:42:10", "Chất lượng: Tốt", "Thiết bị xem live (4)", "Chưa có thiết bị nào đang xem", "Internet: Tốt / Chậm / Mất", "Chưa có stream key (nhờ anh Daniel thêm)".

### Âm thanh, chuyển cảnh, điện thoại làm camera (tab Phòng phát 18/12 đã bỏ, Daniel chốt 22/12)
- Không còn tab: máy tính không có `ViewTabs`, điện thoại còn 4 tab. Lưới cảnh có ảnh nhỏ (`SceneGrid`) và `studio:thumbs` đã xoá.
- Nút loa `SoundButton` (góc tiêu đề thẻ Xem live; điện thoại: cạnh chữ "Đang chiếu"): biểu tượng `VolumeX`/`Volume2` theo khung xem đang tắt/bật tiếng; bấm → `Popover` "Âm thanh": "Nghe trên máy này [Bật tiếng]" + câu tai nghe → đường kẻ → `AudioMixer` ("Tiếng lên sóng"). Chỉ nối WebSocket `role=studio` khi bảng đang mở (`useStudioFeed(open)`).
- **Chuyển hình** [Mờ dần] [Cắt ngay] nằm trong hộp Cài đặt (`settings/TransitionField`, Daniel chốt 22/12 cho đỡ chiếm chỗ), mặc định mờ dần 0,3 giây, dùng cho cả đổi cảnh lẫn đổi nguồn.
- `AudioMixer` → mỗi nguồn 1 `AudioStrip`: tên + nút [Tắt tiếng]/[Đang tắt tiếng] (đỏ) · thanh đo mức (xanh tới -18 dB, vàng tới -6 dB, đỏ; vạch đen = đỉnh) · thanh kéo -60..+6 dB (gửi OBS khi tay dừng 250 ms) · cảnh báo chữ: "Sắp rè: kéo nhỏ lại" (đỉnh ≥ -1 dB), "Chưa nghe tiếng" (im > 8 giây).
- Nút [Điện thoại làm camera (đang gửi/tổng)] (máy tính: cạnh [Mở Chrome cho live]; điện thoại: dưới "Nguồn trong cảnh") → `studio/CameraDialog`: mỗi điện thoại 1 dòng `CameraRow` (mã QR từ `qrcode`, đóng gói sẵn · link + Sao chép · trạng thái Chưa gửi hình / Đang gửi hình / Đang lên sóng · [Xoá] có hỏi lại) + nút [Thêm điện thoại] (tối đa 8). Thêm điện thoại = thêm nguồn "Điện thoại N (camera)" (đang ẩn) vào cảnh đang phát, hiện ở "Nguồn trong cảnh" (Daniel chốt 22/12, không tạo cảnh mới). Hộp ghi rõ: tắt hệ thống live là xoá hết điện thoại, buổi sau thêm lại + quét mã QR mới.
- Trang trên điện thoại `/camera/<mã>` (https 8443, nền tối, `CameraPage`): tên camera → khung xem trước (viền đỏ dày + "ĐANG LÊN SÓNG" khi cảnh của nó đang phát) → Camera trước/sau · Độ nét 720p/1080p → Gửi kèm tiếng [Tắt] → nút to BẮT ĐẦU GỬI HÌNH / DỪNG GỬI HÌNH → "Đang gửi · Mạng: Tốt" → nhắc xoay ngang, cắm sạc.

## B. Màn hình TV `/` và `/kiem-tra` (dùng được bằng remote)

- **Nền tối** (`zinc-950` / `#0b0f14`), chữ trắng. Chữ thân ≥ 24px, tiêu đề ≥ 40px. Nút ≥ 64px chiều cao, rộng, cách nhau ≥ 16px.
- **Điều khiển bằng remote TV:**
  - Mọi phần tử bấm được phải là `button`/`a` focus được, có thuộc tính `data-nav`.
  - Phím ↑↓ (và ←→ nếu lưới) chuyển focus giữa các `[data-nav]`; Enter/OK kích hoạt.
  - Nút chính có `autoFocus`.
  - Focus phải **rất rõ**: `focus-visible:ring-4 ring-amber-400 ring-offset-2 ring-offset-zinc-950`.
- **Không** dùng hover để lộ chức năng (TV không có chuột). Không cuộn trang. Con trỏ chuột ẩn sau 3 giây không động.
- **Bảng màu:** đỏ `#c62828` (nút chính), vàng `#f9a825` (điểm nhấn, viền focus), xanh lá `#2e7d32`. Dùng tiết chế, video là trung tâm.
- **Trang trí theo mùa** (`web/src/lib/season.ts`, Daniel chốt 16/12): từ 1/12 tới hết 6/1 có tuyết rơi + nền đỏ/xanh; ngày khác nền tối trơn (xanh đêm + ánh vàng). **Logo nhà thờ quanh năm** (Daniel chốt 20/12, thay ngôi sao và icon `Church`): `BrandIcon` vẽ `BRAND_LOGO` (`web/public/logo-nha-tho.png`, tách từ logo chi hội: bỏ chữ, chim bồ câu, nền xanh; nền trong suốt, cao hơn rộng nên `className` đặt chiều cao); biểu tượng tab `BRAND_FAVICON` (`favicon-logo.png`). Nền màn chờ `STANDBY_BACKGROUND` (`tvStyles.ts`). Xem trước: `?season=christmas` / `?season=normal`.
- **Tên hiển thị** nằm trong `web/src/config.ts`, không ghi cứng ở component: `APP_NAME` ("Live Nhà Thờ"), `LAUNCHER_NAME` (biểu tượng Desktop "Live Nhà Thờ", tên cũ "BẬT HỆ THỐNG LIVE"). Chữ màn chờ mặc định: `DEFAULT_STANDBY_LOOK` (`shared/standby.ts`), người vận hành sửa trên web.
- **Font:** Be Vietnam Pro (`@fontsource/be-vietnam-pro`, import trong `main.tsx`). Không dùng font từ internet.

### Thành phần màn hình TV
- `StartOverlay` (màn hình vào xem; Daniel chốt 15/12: **1 link chung cho mọi máy, không cài gì**; thu gọn 18/12): ô "Tên thiết bị này" + nút "▶ XEM LIVE". **Máy tính và điện thoại**: một thẻ gọn ở giữa (rộng tối đa 420px, `bg-white/5`, viền `ring-white/10`; chữ 14–18px, ô nhập cao 44px, nút cao 52px). **TV** (`isTvKind`): giữ cỡ to (chữ ≥ 24px, nút ≥ 96px) và câu hướng dẫn remote. Tên đã lưu (`localStorage`) luôn thắng; chưa lưu thì điền sẵn tên đoán từ User-Agent (`guessDeviceName`: "iPhone", "Điện thoại Samsung", "Máy tính Windows", "Samsung TV"…, không đoán được hãng laptop hay đời iPhone) kèm chú thích "Máy tự đoán tên, sửa được". Có tên (đã lưu hoặc đoán) thì focus vào nút (TV chỉ cần bấm OK), không thì focus vào ô nhập. Lần bấm này mở toàn màn hình và cho phép phát có tiếng. Không có bước chọn tầng.
- `VideoStage`: `<video playsInline>` toàn màn hình, `object-contain`, nền đen.
- `TickerOverlay` (**chữ chạy**):
  - Vị trí theo `TICKER_POSITION` trong `web/src/config.ts`, mặc định `'top'` (5% từ mép trên), để không đè lời bài hát ở mép dưới.
  - **Không có thanh nền full-width.** Chỉ một khối `inline-block` ôm sát chữ: `bg-black/40 rounded-full px-6 py-2`, chữ trắng đậm `font-size: clamp(28px, 3.2vw, 56px)`, `text-shadow: 0 2px 6px rgba(0,0,0,.9)`.
  - Chạy phải → trái bằng Web Animations API: `el.animate([{transform:'translateX(<vw>px)'},{transform:'translateX(-<chiều rộng chữ>px)'}], {duration: (vw + w) / TICKER_SPEED * 1000, iterations: repeat, easing: 'linear'})`.
  - Chạy hết (`onfinish`) hoặc nhận `ticker:hide` thì **gỡ khỏi DOM**, không để lại gì trên màn hình.
- **Lớp trình chiếu** `/loi-bai-hat` (`LyricsOverlayPage` → `components/overlay/OverlayStage`, Browser Source trong OBS, nền trong suốt; đơn vị `cqw` nên cùng component chạy trong khung xem trước của trang điều khiển). Daniel chốt 18/12:
  - **Dải nền mờ** (`LowerBand`, 19/12 giống hộp mờ trên slide): đen 55% hết bề ngang, cạnh rõ, cách mép dưới 3cqw, cao ôm chữ; chỉ có ở lời và tựa đề. Lời (`LyricsBand`): Be Vietnam Pro đậm **cố định 3cqw ≈ 58px** ở mọi slide, dòng dài thì xuống dòng. Tựa đề (`TitleBand`, không icon nốt nhạc): tên bài **Playfair Display** (`@fontsource/playfair-display`) in hoa, dòng phụ "Trình bày: …" Be Vietnam Pro nhỏ.
  - **Cửa sổ nhỏ** (`SlideImage`): 4 góc (góc trên chừa chữ chạy TV), rộng 24/34/46% theo cỡ, viền trắng; **Toàn màn hình**: phủ kín, nền đen. **Xoá nền xanh** (`lib/chromaKey.ts`): vẽ qua canvas, tìm màu nền xanh hay gặp nhất rồi tách nền: đúng màu nền → trong suốt, lớp tối mờ đặt trên nền xanh (hộp mờ sau chữ) → giữ thành đen mờ; bỏ viền/nền đen.
- `LiveBadge`: "● LIVE · Tầng 2" nhỏ ở góc dưới trái, mờ dần sau 5 giây.
- `StandbyScreen` (khi chưa phát; TV, laptop, điện thoại dọc/ngang và khung xem thử dùng chung): logo → lời chào → dòng phụ → đồng hồ hoặc "Còn 12:30" → tên máy · dòng cuối, phần nào cũng ẩn/sửa được (`StandbyLook`). Cỡ chữ tính theo khung chứa (`lib/standbyLayout.ts`, chuẩn 1280×720, có cỡ tối thiểu cho điện thoại; không dùng `cqw` vì TV cũ). Nền: theo mùa, ảnh, hoặc video (`StandbyVideo`, tự lặp; bị chặn tiếng thì phát không tiếng) + lớp tối `dim`%. Điện thoại chỉ hiện ảnh chụp từ video. Tuyết: theo mùa / luôn bật / tắt (≤ 40 bông, CSS).
- `UnsupportedScreen`: "Thiết bị này không xem được, hãy dùng laptop + dây HDMI".
- **Điện thoại dọc** (`PHONE_PORTRAIT_QUERY`; Daniel chọn 15/12 "Dọc + Kiểm tra nhanh", để người vận hành đi các tầng kiểm tra):
  - `PhoneTopBar` ("● LIVE" + tên máy) → khung 16:9 (chữ chạy bản thu nhỏ nằm **trên hình**; `StandbyScreen` khi chưa phát, `PhoneStageOverlay` khi đang kết nối/không xem được) → `PhoneViewerPanel`: [Bật tiếng] [Toàn màn hình] + `QuickCheck` (Hình · Tiếng có vạch đo mức · Mạng) + [Đổi tên máy].
  - Mở trang khi điện thoại đang dọc thì **mặc định tắt tiếng**. TV/laptop luôn có tiếng.
  - Xoay ngang → bố cục TV. Đang tắt tiếng thì có nút nhỏ "Bật tiếng" ở góc (`MuteFab`), TV không bao giờ thấy nút này.
  - **Chỉ 1 thẻ `<video>`** ở cùng vị trí cho cả 2 bố cục (`ViewerScreen`), nên xoay máy không làm mất kết nối.
  - Số đo của `QuickCheck` lấy từ `usePlayer(..., { withStats })` (driver gọi `onStats`). Mock đã có; driver thật đo bằng `getStats()` ở T4.
- `/kiem-tra`: danh sách kiểm tra chữ to, ✓ xanh / ✗ đỏ, nút thử phát, nút "Gửi kết quả về máy chính".

## Khung "Xem live" trên trang điều khiển
`LivePreview` dùng khung 16:9 nền đen bo góc trong một Card, đè `TickerOverlay` (cùng component với TV, bản thu nhỏ theo khung) để người vận hành thấy đúng như TV. Mặc định **tắt tiếng**; nút loa (`SoundButton`, 22/12) mở bảng có [Bật tiếng] (`MuteToggle`) kèm chú thích "đeo tai nghe để tránh vọng" + bàn âm thanh. Nút đổi cảnh (`SceneButtons`) nằm ngay dưới hình, trong cùng Card. Khung hình là `PreviewVideo`; bản điện thoại dùng lại cả `PreviewVideo` lẫn `SoundButton`.
