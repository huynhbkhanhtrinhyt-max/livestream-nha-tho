# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2027-01-01 — T59: OBS treo / chưa cài, chiếu PowerPoint nhẹ máy, sức máy chính, nút gọn

**Đã hoàn thành** (chi tiết ở mục T59 của kế hoạch):
- Laptop 1 màn hình không còn bị slide đè; nhận đúng OBS chưa cài / tắt / treo, có [Mở lại OBS].
- Kiểu "Nhẹ máy": PowerPoint chiếu bằng ảnh, không cần mở PowerPoint; tự chọn theo sức máy; nhận ra game.
- Nút sức máy, nút gọn, Dừng chiếu đỏ, công tắc gạt. Sửa lỗi PowerPoint bị tắt ngang là bấm chiếu hỏng mãi.
- Cài đặt: công tắc và ô chọn lưu ngay khi gạt (trước đó đóng hộp mà chưa bấm LƯU là mất).
- Sau khi Daniel thử: nút Kiểu chiếu gọn vào hàng cách hiện, ẩn khi xem FreeShow; máy 1 màn hình hết đứng mãi ở "Đang chuẩn bị PowerPoint 50%". Slide Nhẹ máy mờ dần như FreeShow. Đã thử trên hệ thống thật, 1 màn hình, đang phát: 0/12 lần giật; chưa đo lại trên máy chiếu.

**Trạng thái:** Daniel yêu cầu đưa lên `main` 1/1/2027. Đã thử trên hệ thống thật của máy dev: không OBS, chưa phát, đang phát, Dây HDMI, mạng, 1 màn hình, OBS treo. Chưa thử laptop của Daniel, file game thật.

**Bước tiếp theo:** Daniel cập nhật laptop rồi thử. Chụp lại ảnh hướng dẫn + PDF. Xem chỗ giật thỉnh thoảng khi chưa mở OBS (PowerPoint → FreeShow).

**Quyết định quan trọng & lý do:** máy mạnh (8 luồng, 16 GB) giữ PowerPoint thật vì Daniel muốn đủ hiệu ứng; máy yếu không tự chiếu game mà khuyên mở PowerPoint.

### 2026-12-31 (chiều) — T58: thanh thời gian hết giật lùi, tự giảm video nặng theo cấu hình máy

**Đã hoàn thành** (chi tiết ở mục T58 của kế hoạch):
- Video 4K thêm lúc đang phát nay dùng ngay bản nhẹ có sẵn: CPU OBS 52% → 11%, thanh thời gian 0 lần lùi.
- Nút "Tự giảm video nặng cho máy mượt" trong Cài đặt, mức giảm theo card / CPU / RAM.
- Cập nhật 2 hướng dẫn + PDF (cả `Business/guide`), CLAUDE.md (/init).

**Trạng thái:** Daniel yêu cầu đưa lên `main` 31/12. Đã thử trên hệ thống thật của máy dev: không OBS, OBS chưa phát, đang phát. Chưa thử máy nhà thờ, máy yếu.

**Bước tiếp theo:** Daniel duyệt có sửa 2 lỗi có sẵn ở T58 không; chọn thêm cách làm máy nhẹ (camera). Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** giảm xuống Full HD, không phải 2K: OBS và TV đều ở Full HD nên 2K không nét hơn mà máy nặng hơn.

### 2026-12-31 — T57: hết giật khi đổi PowerPoint ↔ FreeShow, phần trăm tải FreeShow, hết chớp cửa sổ đen

**Đã hoàn thành** (chi tiết ở mục T57 của kế hoạch):
- Đổi PowerPoint ↔ FreeShow trên live: giật 11/12 → 0. Đo cả lúc chưa mở OBS, đang phát, bật cửa sổ nhỏ, FreeShow đang mở.
- Sửa lỗi có sẵn: bật lại phần mềm lúc đang có slide thì bài cũ kẹt trên máy chiếu, live đen.
- FreeShow có phần trăm chuẩn bị từng mục; mở và cập nhật không còn cửa sổ đen; thêm công cụ `scripts/do-giat.mjs`. /init: rule phủ đủ các file mới.
- Daniel gửi video: 3 khung bên phải của màn hình điều khiển nhảy mỗi 5 giây, do dòng phần trăm FreeShow loé lên cả khi không có gì phải đọc. Đã sửa, đo lại 0 lần.

**Trạng thái:** Daniel yêu cầu đưa lên `main` 31/12. Chưa thử với camera thật, bài hát có video nền, máy nhà thờ.

**Bước tiếp theo:** cập nhật máy nhà thờ rồi thử. Cập nhật hướng dẫn sử dụng + PDF. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** sửa phần hình là phải tự đo giật trước khi báo xong (Daniel chốt), vì nhiều lần sửa chỗ này lại hỏng chỗ kia.
