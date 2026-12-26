# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-26 — T41: hình nhà thờ ở thanh dưới, chiếu slide bằng 1 màn hình, thêm ảnh / video

**Đã hoàn thành** (chi tiết ở mục T41 của kế hoạch):
- Cửa sổ mở / cập nhật / cài đặt hiện logo nhà thờ ở thanh dưới của Windows thay hình PowerShell.
- Máy này chạy được khi máy chỉ có 1 màn hình: OBS quay thẳng cửa sổ đang chiếu của PowerPoint / FreeShow.
- Nút [Ảnh / video] ở thẻ Xem live và trên điện thoại, mục Đã dùng giữ file cho buổi sau.
- Hướng dẫn .md + 2 PDF (mục 3.1, 3.3).

**Trạng thái:** trên `dev`, chưa lên `main`. Đã thử bằng bản OBS riêng, chưa chạy trên hệ thống thật của Daniel (phải bấm lại biểu tượng để dựng bản mới). `CLAUDE.md` có chỗ sửa chưa commit, chờ Daniel xem.

**Bước tiếp theo:** Daniel thử theo mục T41. Hỏi Daniel gỡ `liveMonitor` (đã tự ngừng từ 26/12). Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** Daniel chọn quay cửa sổ thay vì lấy ảnh từng slide để giữ hiệu ứng. Điểm yếu là cửa sổ bị thu nhỏ thì mất hình, nên phần mềm tự cho nó hiện lại phía sau. Phần mềm không tự đẩy slide ra sau lúc bấm F5, vì máy chiếu để kiểu Nhân bản thì hội chúng đang nhìn đúng màn hình đó.

### 2026-12-25 (đêm) — T40: Máy này theo đúng máy chiếu, tựa đề hết lộn xộn, trễ theo ms

**Đã hoàn thành** (chi tiết ở mục T40 của kế hoạch):
- Kiểu Máy này: lấy đúng phần mềm đang nằm trên ở máy chiếu (PowerPoint hay FreeShow); FreeShow chỉ có video nền cũng lên live.
- Tựa đề "Lời tự động": nhận thể loại / đơn ca / người hát / tên bài bằng từ khoá + cỡ chữ + họ tên người Việt, luôn 1 mẫu.
- Thiết bị xem live: số trễ ms có màu + nút Tất cả về hiện tại.

**Trạng thái:** trên `dev`, chưa lên `main`. Lúc làm hệ thống trên máy dev đang phát nên chỉ đọc thử với FreeShow thật, chưa bấm chiếu PowerPoint + FreeShow cùng lúc. `CLAUDE.md` có chỗ sửa từ `/init` chưa commit, chờ Daniel xem.

**Bước tiếp theo:** Daniel bấm lại biểu tượng rồi thử mục T38, T40. FreeShow đang tắt tăng tốc phần cứng nên video nền ăn nhiều CPU, OBS từng bỏ 27–49% khung hình lúc 19:07–19:08: hỏi Daniel có bật lại không.

**Quyết định quan trọng & lý do:** không đoán phần mềm nào đang chiếu theo dữ liệu của nó mà hỏi Windows cửa sổ nào nằm trên cùng, vì FreeShow mặc định luôn nằm trên PowerPoint và vẫn báo "đang chiếu" cả khi cửa sổ chiếu đã tắt.

### 2026-12-25 (tối) — T38 + T39: 1 máy vừa chiếu vừa phát, zoom, giao diện tối, TV hết trễ dồn

**Đã hoàn thành** (Daniel chốt qua 2 hộp câu hỏi, chi tiết ở mục T38, T39 của kế hoạch):
- Kiểu nhận slide **Máy này** + nút Trước / Sau (máy tính, điện thoại). Thử với PowerPoint thật và 1 bản OBS riêng.
- Phóng to hình xem live thả tay vẫn giữ; zoom gần / xa từng nguồn trên sóng; giao diện tối.
- Đo được TV xem bằng HLS bị trễ dồn 6,6 giây sau 1 lần nghẽn, đã sửa; mỗi thiết bị hiện độ trễ + nút Về hiện tại.
- Hướng dẫn .md + 2 PDF có mục 3.3 (Máy này).

**Trạng thái:** trên `dev`, chưa lên `main`. Hệ thống đang mở trên máy dev vẫn là bản cũ tới khi bấm lại biểu tượng. `CLAUDE.md` có chỗ sửa từ `/init` chưa commit, chờ Daniel xem.

**Bước tiếp theo:** Daniel thử theo mục T38, T39 (FreeShow thật, iPhone, TV LG). Sau đó C8 (báo tiếng im trước khi phát). Từ 26/12 gỡ `liveMonitor`.

**Quyết định quan trọng & lý do:** giữ cả 3 kiểu nhận slide, vì 1 máy mà treo thì mất cả máy chiếu lẫn live. TV trễ thì nhảy tới chứ không phát nhanh: phát nhanh đã thử 24/12, bị giật.
