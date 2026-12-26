# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-26 (chiều) — T43: bảng slide + chọn bài trong thẻ Thiết bị trình chiếu

**Đã hoàn thành** (chi tiết ở mục T43 của kế hoạch):
- Kiểu Máy này: xem hết slide của bài đang mở trong PowerPoint / FreeShow, bấm slide nào chiếu slide đó, chọn bài khác, Bắt đầu / Dừng chiếu, có cả trên điện thoại. Daniel duyệt giao diện.
- Bấm chiếu PowerPoint từ thẻ trên máy 1 màn hình thì cửa sổ chiếu tự nằm phía sau.
- Hướng dẫn .md + 2 PDF (mục 3.3).

**Trạng thái:** trên `dev`, chưa lên `main`. Đã thử bằng mã server thật với PowerPoint (file thử), FreeShow hồ sơ tạm và OBS riêng; chưa chạy trên hệ thống thật của Daniel (phải bấm lại biểu tượng), chưa thử với máy chiếu. `CLAUDE.md` có chỗ sửa chưa commit, chờ Daniel xem.

**Bước tiếp theo:** Daniel thử theo mục T42, T43. Hỏi Daniel gỡ `liveMonitor`. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** ô slide FreeShow là chữ, không phải ảnh, vì FreeShow mất 6,6 giây cho 1 ảnh và phải mở thêm cửa sổ ẩn, nặng máy đang phát. Không đưa kho media của FreeShow vào (Daniel chọn mức "Slide + chọn bài").

### 2026-12-26 (chiều) — T42: FreeShow chiếu được ngay khi máy chỉ có 1 màn hình

**Đã hoàn thành** (chi tiết ở mục T42 của kế hoạch):
- Cửa sổ chiếu FreeShow nằm ngoài màn hình (chỗ máy chiếu đã rút) vẫn lên live, trước đây bị bỏ sót.
- Nút [Chỉnh giúp FreeShow] cho máy bị FreeShow báo "Could not show output window on current display".
- Câu báo chưa bật API theo chữ của Daniel; tên ảnh / video dài hết tràn.

**Trạng thái:** trên `dev`, chưa lên `main`. Đã thử với FreeShow thật (hồ sơ tạm) + OBS riêng; chưa thử cắm lại máy chiếu. `CLAUDE.md` có chỗ sửa chưa commit, chờ Daniel xem.

**Bước tiếp theo:** T43 (Daniel chốt 26/12): bảng slide + chọn bài trong kiểu Máy này. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** đặt cửa sổ chiếu ra hẳn ngoài màn hình thay vì khoá nó ở màn hình chính, vì slide không che màn hình người vận hành và cắm máy chiếu vào thì FreeShow vẫn tự đưa sang. Lúc thử đã gọi nhầm API vào FreeShow thật của Daniel (tạo 1 bài thử, đổi slide), đã gỡ; từ nay bản thử phải dùng cổng API riêng.

### 2026-12-26 — T41: hình nhà thờ ở thanh dưới, chiếu slide bằng 1 màn hình, thêm ảnh / video

**Đã hoàn thành** (chi tiết ở mục T41 của kế hoạch):
- Cửa sổ mở / cập nhật / cài đặt hiện logo nhà thờ ở thanh dưới của Windows thay hình PowerShell.
- Máy này chạy được khi máy chỉ có 1 màn hình: OBS quay thẳng cửa sổ đang chiếu của PowerPoint / FreeShow.
- Nút [Ảnh / video] ở thẻ Xem live và trên điện thoại, mục Đã dùng giữ file cho buổi sau.
- Hướng dẫn .md + 2 PDF (mục 3.1, 3.3).

**Trạng thái:** trên `dev`, chưa lên `main`. Đã thử bằng bản OBS riêng, chưa chạy trên hệ thống thật của Daniel (phải bấm lại biểu tượng để dựng bản mới). `CLAUDE.md` có chỗ sửa chưa commit, chờ Daniel xem.

**Bước tiếp theo:** Daniel thử theo mục T41. Hỏi Daniel gỡ `liveMonitor` (đã tự ngừng từ 26/12). Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** Daniel chọn quay cửa sổ thay vì lấy ảnh từng slide để giữ hiệu ứng. Điểm yếu là cửa sổ bị thu nhỏ thì mất hình, nên phần mềm tự cho nó hiện lại phía sau. Phần mềm không tự đẩy slide ra sau lúc bấm F5, vì máy chiếu để kiểu Nhân bản thì hội chúng đang nhìn đúng màn hình đó.
