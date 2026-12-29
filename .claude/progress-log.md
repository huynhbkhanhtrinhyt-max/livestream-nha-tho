# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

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

### 2026-12-29 (trưa) — T52: hết giật lag, máy chiếu theo Lời tự động, chiếu bài FreeShow không cần mở FreeShow

**Đã hoàn thành** (chi tiết ở mục T52 của kế hoạch):
- Tìm ra gốc của giật lag: video nền Giáng sinh là 4K kiểu AV1, CPU phải gánh ~40% cả máy cho mỗi nơi phát. Phần mềm tự làm bản nhẹ, OBS còn 3–7%.
- Đổi bài PowerPoint bắt đầu sau 0,07–0,2 giây (mở sẵn mọi bài); thanh thời gian không còn đứng hay nhảy.
- FreeShow đang tắt vẫn chiếu được bài hát, media, âm thanh; nút [FreeShow] lúc nào cũng có.
- Chưa mở OBS: các nút cách hiện có tác dụng, máy chiếu giống khung Xem live. Có OBS: Lời tự động làm máy chiếu đổi theo.

**Trạng thái:** trên `dev`, chưa lên `main`. Đã thử trên hệ thống thật của máy dev với OBS, PowerPoint, FreeShow, 2 màn hình.

**Bước tiếp theo:** Daniel thử, duyệt thì đưa T50 + T51 + T52 lên `main`. Viết lại hướng dẫn sử dụng + PDF. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** thấy giật lag thì xem CPU và kiểu nén của video đang chiếu trước, đừng sửa giao diện trước. Bài FreeShow tự chiếu dùng chung 1 cách vẽ cho OBS, khung Xem live và máy chiếu.
