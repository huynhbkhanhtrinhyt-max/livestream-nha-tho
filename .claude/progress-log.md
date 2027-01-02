# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2027-01-02 — T60 logo + nhớ lựa chọn, T61 Bầu cử

**Đã hoàn thành:** T60, T61 (chi tiết ở kế hoạch). Mọi lựa chọn UI đã hỏi Daniel qua hộp câu hỏi. Đã thử giao diện bằng dữ liệu giả (máy tính, điện thoại, 20 người).

**Bầu cử đợt 2 (cùng ngày):** Ctrl + N, thẻ điền tên, sửa tên, nhắc trùng, Ctrl + Y, nền trắng. Mới thử bằng dữ liệu giả.

**Chưa làm:** thử T61 trên hệ thống thật + đo giật (hệ thống đang mở trên máy dev, chưa xin bật lại). T62, T63 mới ghi quyết định, chưa viết code.

**Quyết định quan trọng & lý do:** bảng bầu cử đi đúng đường của bài tự chiếu (`ownShow`), nên không thêm gì vào OBS / máy chiếu. Trên bảng bấm, tên không đổi chỗ để đọc phiếu nhanh khỏi bấm nhầm. Bằng phiếu thì không tự chọn.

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
