# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-29 (chiều tối) — T54: hết nhấp nháy khi cắm HDMI, tự nhận biết cắm / rút HDMI

**Đã hoàn thành** (chi tiết ở mục T54 của kế hoạch):
- Đổi bài PowerPoint: slide đè lên gương 5 lần / 16 lần đổi → 0; hiệu ứng mờ dần có lại (tấm che hỏng ngầm từ T53).
- Rút HDMI: khung Xem live không còn đứng hình, slide không che màn hình điều khiển. Cắm lại: slide tự về máy chiếu.
- Đối chiếu CLAUDE.md với code.

**Trạng thái:** đã lên `main` theo lời Daniel (T50 → T54). Đã thử trên hệ thống thật của máy dev với OBS, PowerPoint, 2 màn hình; rút / cắm giả lập bằng DisplaySwitch, chưa thử với FreeShow.

**Bước tiếp theo:** Daniel rút / cắm dây thật. Viết lại hướng dẫn sử dụng + PDF. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** script có C# nạp lỗi thì im lặng bỏ qua, nên thêm test nạp thử thay vì tin là nó chạy.

### 2026-12-29 (chiều) — T53: máy chiếu giống khung Xem live, hết nhấp nháy khi đổi bài, chỉnh được nền FreeShow

**Đã hoàn thành** (chi tiết ở mục T53 của kế hoạch):
- Chọn PowerPoint / FreeShow trong 1 bảng nhỏ. Cửa sổ nhỏ + đang mở OBS: máy chiếu y hệt khung Xem live, kể cả camera.
- Đổi bài PowerPoint hết nhấp nháy (cùng 1 chuỗi đổi bài: 38 khung hình chớp → 0). Đổi bài FreeShow xong vẫn chỉnh được nền.
- Đối chiếu CLAUDE.md với code (T50–T52).

**Trạng thái:** trên `dev`, chưa lên `main`. Đã thử trên hệ thống thật của máy dev với OBS, PowerPoint, camera, 2 màn hình; chưa thử với FreeShow đang mở và chưa phát sóng thật.

**Bước tiếp theo:** Daniel nhìn máy chiếu, duyệt thì đưa T50 → T53 lên `main`. Viết lại hướng dẫn sử dụng + PDF. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** máy chiếu lấy hình từ cửa sổ chiếu của OBS qua 1 cửa sổ "không cho quay", để OBS vẫn quay được slide thật ở dưới, giữ hiệu ứng chữ và không lồng hình.

### 2026-12-29 (trưa) — T51: thẻ Xem live gọn, camera, thư mục PowerPoint / FreeShow, đổi bài mượt

**Đã hoàn thành** (chi tiết ở mục T51 của kế hoạch):
- Thẻ Xem live 1 hàng mỗi nguồn; video tự lặp, thanh giờ chạy đều; thêm / tắt / gỡ camera ngay ở thẻ.
- Bài PowerPoint lấy từ thư mục, không cần mở PowerPoint; đổi bài mờ dần, bài đã chiếu giữ sẵn. FreeShow có tab Media + Âm thanh.

**Trạng thái:** trên `dev`, chưa lên `main`. Đã thử trên hệ thống thật của máy dev: OBS, PowerPoint, FreeShow, 2 màn hình.

**Bước tiếp theo:** Daniel chép file vào `Documents\Powerpoint` rồi thử, duyệt thì đưa T50 + T51 lên `main`. Viết lại hướng dẫn sử dụng. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** đổi bài dùng tấm che chụp từ máy chiếu, không dùng ảnh slide mới, vì Daniel muốn giữ hiệu ứng chữ. Bài giữ sẵn phải ẩn cửa sổ, không thì bấm Esc là lộ bài cũ.
