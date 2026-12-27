# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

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

### 2026-12-26 (tối, đợt 2) — T47: giới hạn dung lượng nhật ký, tách CLAUDE.md

**Đã hoàn thành** (chi tiết ở mục T47 của kế hoạch):
- Thư mục `logs/` quá 20 MB thì lúc bật hệ thống tự xoá phần cũ, còn khoảng 10 MB.
- Tách CLAUDE.md thành 4 file rule theo tính năng.

**Trạng thái:** đã lên `main` (Daniel yêu cầu 26/12). Đã thử với file giả, chưa bật lại hệ thống thật.

**Bước tiếp theo:** Daniel bấm lại biểu tượng 1 lần. Máy nhà thờ cập nhật trong Cài đặt. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** chỉ dọn lúc bật (Daniel chọn), vì file đang ghi bị Windows khoá. Theo dõi từ xa để tắt nhưng giữ code, chỉ bật lại khi Daniel yêu cầu.
