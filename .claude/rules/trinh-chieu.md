---
paths:
  - "server/src/services/{lyrics*,hdmi*,local*,slideDeck*,powerpointDeck}.ts"
  - "server/src/services/{obsHdmi*,obsOverlay*,obsPin*,obsScreen*,obsWindow*}.ts"
  - "server/src/services/{freeshow,projectors}/**"
  - "server/src/liveSlides.ts"
  - "server/src/lib/{lyricsSender,freeshowApp}*.ts"
  - "server/src/controllers/{lyrics,deck}Controller.ts"
  - "shared/{lyrics,hdmi,localSlides,projectorModes,slideDeck,slideKind,titleParts,titleWords}*.ts"
  - "web/src/components/overlay/**"
  - "web/src/components/control/projector/**"
  - "web/src/pages/LyricsOverlayPage.tsx"
  - "scripts/{gui-loi-bai-hat*,doc-powerpoint}.ps1"
  - "scripts/lib/{man-hinh-chieu,bang-slide}.ps1"
---
# Trình chiếu: lời bài hát, slide PowerPoint / FreeShow, dây HDMI, Máy này

Tách từ `CLAUDE.md` 26/12/2026. Đổi hành vi thì sửa luôn ở đây.

- **Thiết bị trình chiếu** (18/12): `lyricsService` ghép `projectors/projectorRegistry` (máy + slide/ảnh nhận từ PowerPoint REST và `freeshow/freeshowService`), `projectorStore` (máy lên hình + cách hiện từng máy, `data/projectors.json`) và `projectorDisplay` (hàm thuần → `OverlayDisplay`). Phân loại slide "Lời tự động" ở `shared/slideKind.ts`: mục chương trình ("Cầu Nguyện Khai Lễ", "Đọc Kinh Thánh: Giăng 1: 1-14", "Diễn Văn I: …") hiện dải tựa đề như tên bài hát (Daniel chốt 23/12); bìa chương trình và câu hỏi giao lưu vẫn ẩn. Tựa đề luôn xếp 1 mẫu (tên bài to + 1 dòng phụ); nhận sai thì thêm từ khoá ở `shared/titleWords.ts` + 1 test, không viết luật riêng cho 1 slide (25/12). FreeShow (`services/freeshow/`): quét cổng 5511 cả dải /24 của mọi card mạng; FreeShow 1.6.8 không tự báo đổi slide nên server phải **hỏi** (`freeshowPoll.ts`, sửa 23/12): câu nhẹ `REQUEST_PROGRESS` (0,8 KB, có số thứ tự slide) mỗi 0,4 giây, cùng bài thì đổi lời ngay từ dữ liệu bài đã có. **Đừng hỏi `OUT` theo nhịp nhanh:** mỗi lần hỏi, FreeShow gửi cả bài hát + ảnh nền video 200–860 KB cho mọi máy đang nối, nghẽn wifi và lời trễ dồn vài giây; `OUT` chỉ để biết đang chiếu bài nào (bài đổi, slide đứng yên, 10 giây 1 lần). Ảnh slide chụp từng tấm (`freeshowSnapshot.ts`, lệnh `OUTPUT_FRAME`, FreeShow không hiện thông báo chụp màn hình); FreeShow không trả lời mới quay về nhận theo đợt (`freeshowBurst.ts`). Không nhận ảnh liên tục vì làm nghẽn wifi. `obsOverlay.ts` tự thêm Browser Source `/loi-bai-hat` vào mọi cảnh OBS và giữ nó trên cùng (Daniel chốt 20/12); bị xoá trong OBS giữa buổi (`SceneItemRemoved`/`InputRemoved`) thì tự thêm lại (22/12). Phía web, `components/overlay/*` dùng đơn vị `cqw` nên cùng component vẽ trang `/loi-bai-hat` trong OBS lẫn khung xem trước trên trang điều khiển.
- **Slide qua dây HDMI** (21/12): `hdmiService` (lưu `source` + `hdmi` trong `data/projectors.json`, file cũ thiếu 2 trường vẫn đọc được) điều khiển `obsHdmi` (tự dựng cảnh phụ `_HDMI hình (tự động)`, đặt vào mọi cảnh ngay dưới Lời bài hát; vị trí ở `hdmiLayout`). Lời tự động qua HDMI **luôn lấy chữ qua mạng nội bộ** từ máy đang chọn (`routedDisplay` trong `projectorDisplay.ts`). Hai cách khác đã bỏ, không làm lại: "lọc chữ trắng" (23/12, lộ nền trình chiếu; `OLD_BAND` trong `obsHdmi.ts` chỉ để gỡ cảnh cũ) và "đọc chữ trên hình" (OCR tesseract, 24/12: đêm lễ đọc sai quá nhiều). Đang chọn Dây HDMI thì OBS vừa nối là tự thêm cảnh `_HDMI`; chọn Mạng nội bộ thì `obsHdmiRemove.ts` gỡ hết (Daniel chốt 22/12). Lớp / cảnh phụ `_HDMI …` bị xoá trong OBS giữa buổi → `obsHdmiWatch` (gom sự kiện 300 ms) → `hdmi.refreshObs()` dựng lại (22/12).
- **Máy này** (25/12): `localSlides.ts` ghép `localPowerpoint.ts` (chạy ẩn `scripts/doc-powerpoint.ps1`), FreeShow ở 127.0.0.1 (API 5506) và màn hình thứ 2 trong OBS (`obsScreen.ts`, chung lớp `_HDMI`). **Máy chiếu thấy gì thì live thấy vậy:** `scripts/lib/man-hinh-chieu.ps1` hỏi Windows cửa sổ trình chiếu nào nằm trên cùng, `projectors/localDevice.ts` lấy cái đó; không có gì đang chiếu thì ẩn ngay để không lộ màn hình nền. **Máy 1 màn hình** (26/12): quay thẳng cửa sổ đang chiếu (`obsWindow.ts`). Bảng slide: `slideDeck.ts`. Đừng đoán theo dữ liệu phần mềm: FreeShow vẫn báo "đang chiếu" khi cửa sổ chiếu đã tắt.
- **Lớp tự động luôn vừa khung + khoá** (24/12, đêm lễ cửa sổ trình chiếu to quá khung, phải kéo tay): lớp Lời bài hát phủ kín và nằm trên cùng nên bấm vào khung hình OBS là kéo trúng nó. `services/obsPin.ts` đặt lại đúng khung + khoá lớp Lời bài hát và lớp `_HDMI` mỗi lần OBS vừa nối / đổi danh sách cảnh, đang lệch thì ghi nhật ký lệch bao nhiêu.
