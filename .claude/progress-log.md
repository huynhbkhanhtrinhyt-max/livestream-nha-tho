# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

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

### 2026-12-27 — T48: đổi bài PowerPoint không lộ màn hình nền, bấm biểu tượng tự mở lại OBS

**Đã hoàn thành** (chi tiết ở mục T48 của kế hoạch):
- Kiểu "Máy này": bấm chiếu bài khác thì bài cũ giữ trên máy chiếu tới khi bài mới vẽ xong phía sau, rồi cắt thẳng sang.
- Bấm biểu tượng lúc OBS đã tắt thì tự mở lại OBS; máy dev sửa script đọc PowerPoint thì tự khởi động lại.
- Bản đầu (95db37f) bị lỗi trong phần mềm thật vì chỉ thử bằng cách gọi thẳng hàm; đã sửa và đo lại qua API của nút bấm.

**Trạng thái:** đã lên `main` cùng T49 (Daniel yêu cầu 27/12). Đã đo trên PowerPoint + màn HDMI thật của Daniel. Chưa thử PowerPoint chung với FreeShow và máy 1 màn hình.

**Bước tiếp theo:** máy nhà thờ cập nhật trong Cài đặt. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** chờ theo thời lượng hiệu ứng ghi trong file + 0,25 giây, không hỏi PowerPoint "vẽ xong chưa" vì lúc chạy hiệu ứng nó trả lời thất thường.
