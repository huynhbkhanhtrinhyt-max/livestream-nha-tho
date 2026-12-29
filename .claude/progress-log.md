# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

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

### 2026-12-29 — T50: loa + tua trên hàng nguồn, xem trước không cần OBS, nền máy chiếu, bố cục mới

**Đã hoàn thành** (chi tiết ở mục T50 của kế hoạch):
- Nút loa (mặc định tắt) + thanh kéo để tua; công tắc "Tự mở OBS", khung Xem live vẽ được slide và ảnh / video khi chưa có OBS, [MỞ OBS VÀ PHÁT]; tắt slide thì máy chiếu hiện ảnh / video; các thẻ dưới trải hết ngang.
- Bổ sung CLAUDE.md: luồng dữ liệu web, 2 đường tắt phần mềm.

**Trạng thái:** trên `dev`, chưa lên `main`. Đã thử trên hệ thống thật của máy dev với PowerPoint + 2 màn hình + OBS.

**Bước tiếp theo:** Daniel thử, duyệt thì đưa lên `main`. Thử FreeShow + điện thoại thật. Làm lại ảnh trong hướng dẫn sử dụng. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** nền máy chiếu dùng cửa sổ Edge riêng, không dùng bộ phát video của Windows (đứng hình rồi vỡ hình). Công tắc mặc định Bật để máy nhà thờ thấy lỗi camera, tiếng trước giờ lễ.

### 2026-12-27 (chiều) — T49: hết chớp đen mỗi 5 giây ở kiểu "Máy này"

**Đã hoàn thành** (chi tiết ở mục T49 của kế hoạch):
- Khung Xem live lâu lâu giật là do cứ 5 giây hình đen 1 khung: phần mềm hỏi OBS danh sách màn hình, OBS quay lại màn hình từ đầu. TV cũng bị. Đã đổi sang câu hỏi không đụng tới nguồn.

**Trạng thái:** đã lên `main` (Daniel yêu cầu 27/12). Đo trên hệ thống thật: 0 hình đen. Chưa rút / cắm dây máy chiếu thật để thử.

**Bước tiếp theo:** máy nhà thờ cập nhật trong Cài đặt, rồi thử rút / cắm dây máy chiếu 1 lần. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** chỉ hỏi danh sách màn hình khi cách xếp màn hình đổi, vì mỗi lần hỏi là 1 khung đen trên live.
