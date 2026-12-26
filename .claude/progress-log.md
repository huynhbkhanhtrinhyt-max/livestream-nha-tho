# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-26 (chiều) — T45: ảnh / video chiếu luôn + nút gỡ, ô link mới, Chỉnh giúp FreeShow bật luôn API

**Đã hoàn thành** (chi tiết ở mục T45 của kế hoạch):
- Thêm ảnh / video hoặc Thêm lại: chưa phát thì chiếu luôn, đang phát thì để ẩn + nút [Chiếu ngay]. Nút ✕ gỡ được cả khi đang chiếu. Mục Đã dùng có nút [Xoá].
- Link xem live nằm trong ô có biểu tượng sao chép.
- Chỉnh giúp FreeShow bật cả API, nằm gọn trong khung báo; đã chỉnh rồi thì không bắt chỉnh lại.
- Hướng dẫn .md + 2 PDF, chụp lại 3 ảnh.

**Trạng thái:** trên `dev`, chưa lên `main`. Đã thử mã server thật với FreeShow hồ sơ tạm và OBS riêng; chưa chạy trên hệ thống thật của Daniel (phải bấm lại biểu tượng), chưa thử với máy chiếu. `CLAUDE.md` có chỗ sửa chưa commit, chờ Daniel xem.

**Bước tiếp theo:** Daniel thử theo mục T42–T45. Hỏi Daniel gỡ `liveMonitor`. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** đang phát thì không tự chiếu ảnh vừa thêm (Daniel chọn), vì khung Xem live lúc đó chính là hình trên TV. Biết API của FreeShow bật hay tắt thì thử nối cổng 5506, không tin file cài đặt: FreeShow chỉ ghi file lúc thoát.

### 2026-12-26 (chiều) — T44: bảng slide nằm ngang hình Xem live, trải hết bề ngang

**Đã hoàn thành** (chi tiết ở mục T44 của kế hoạch):
- Thẻ Thiết bị trình chiếu lên đầu cột phải và xếp gọn; bảng slide nằm ngang hình Xem live.
- Màn hình điều khiển trải gần hết bề ngang, kéo thanh giữa để chia 2 cột, nút − + đổi cỡ slide, máy tự nhớ.
- Gỡ hẳn Xoá nền xanh lá (cả phần tự gỡ bộ lọc cũ trong OBS).
- Hướng dẫn .md + 2 PDF, chụp lại 7 ảnh.

**Trạng thái:** trên `dev`, chưa lên `main`. Mới xem bằng dữ liệu giả ở 1920, 1366, 1024 và 390 px; chưa chạy trên hệ thống thật của Daniel (phải bấm lại biểu tượng). `CLAUDE.md` có chỗ sửa chưa commit, chờ Daniel xem.

**Bước tiếp theo:** Daniel thử theo mục T42, T43, T44. Hỏi Daniel gỡ `liveMonitor`. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** Daniel chọn thêm thanh kéo dù người mới dễ lỡ tay, nên có mức tối thiểu 460 px mỗi cột và bấm đúp để về mặc định. Cỡ slide tính bằng số ô mỗi hàng (không phải phần trăm) để lúc nào ô cũng xếp vừa khung.

### 2026-12-26 (chiều) — T43: bảng slide + chọn bài trong thẻ Thiết bị trình chiếu

**Đã hoàn thành** (chi tiết ở mục T43 của kế hoạch):
- Kiểu Máy này: xem hết slide của bài đang mở trong PowerPoint / FreeShow, bấm slide nào chiếu slide đó, chọn bài khác, Bắt đầu / Dừng chiếu, có cả trên điện thoại. Daniel duyệt giao diện.
- Bấm chiếu PowerPoint từ thẻ trên máy 1 màn hình thì cửa sổ chiếu tự nằm phía sau.
- Hướng dẫn .md + 2 PDF (mục 3.3).

**Trạng thái:** trên `dev`, chưa lên `main`. Đã thử bằng mã server thật với PowerPoint (file thử), FreeShow hồ sơ tạm và OBS riêng; chưa chạy trên hệ thống thật của Daniel (phải bấm lại biểu tượng), chưa thử với máy chiếu. `CLAUDE.md` có chỗ sửa chưa commit, chờ Daniel xem.

**Bước tiếp theo:** Daniel thử theo mục T42, T43. Hỏi Daniel gỡ `liveMonitor`. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** ô slide FreeShow là chữ, không phải ảnh, vì FreeShow mất 6,6 giây cho 1 ảnh và phải mở thêm cửa sổ ẩn, nặng máy đang phát. Không đưa kho media của FreeShow vào (Daniel chọn mức "Slide + chọn bài").
