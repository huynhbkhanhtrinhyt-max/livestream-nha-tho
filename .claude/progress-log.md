# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-26 (tối, đợt 2) — T47: giới hạn dung lượng nhật ký, tách CLAUDE.md

**Đã hoàn thành** (chi tiết ở mục T47 của kế hoạch):
- Thư mục `logs/` quá 20 MB thì lúc bật hệ thống tự xoá phần cũ, còn khoảng 10 MB.
- Tách CLAUDE.md thành 4 file rule theo tính năng.

**Trạng thái:** đã lên `main` (Daniel yêu cầu 26/12). Đã thử với file giả, chưa bật lại hệ thống thật.

**Bước tiếp theo:** Daniel bấm lại biểu tượng 1 lần. Máy nhà thờ cập nhật trong Cài đặt. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** chỉ dọn lúc bật (Daniel chọn), vì file đang ghi bị Windows khoá. Theo dõi từ xa để tắt nhưng giữ code, chỉ bật lại khi Daniel yêu cầu.

### 2026-12-26 (tối) — T46: phím ← → qua slide, viết lại 2 hướng dẫn, đưa lên `main`

**Đã hoàn thành** (chi tiết ở mục T46 của kế hoạch):
- Bỏ 2 nút Trước / Sau dưới bảng slide, thay bằng phím ← → hoặc bấm ô slide.
- Viết lại 2 hướng dẫn cho người ít rành máy: phần bắt buộc lên đầu, phần khi cần để sau, mỗi bước 1 câu + ảnh khoanh số. PDF nay dựng thẳng từ file .md.
- Chạy lại từng bước từ máy trống: bộ cài (Node 26.15.1), OBS 33.0.3 và FreeShow 1.6.8 như mới cài, rồi cả 1 buổi live trên hệ thống thật của Daniel (Daniel cho phép).

**Trạng thái:** đã lên `main` (Daniel yêu cầu 26/12). Chưa thử trên máy Windows mới tinh thật (chưa chạy được hộp hỏi quyền, winget, tường lửa), chưa thử với máy chiếu, dây HDMI, TV thật.

**Bước tiếp theo:** máy nhà thờ cập nhật bản mới trong Cài đặt. Hỏi Daniel xoá 39 ảnh + 6 file HTML + `tach.css` cũ trong `docs/pdf/_nguon/` không còn dùng; gỡ `liveMonitor`. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** OBS mới cài đã đúng sẵn hình 720p 30 hình/giây, 48 kHz, không trễ, nên hướng dẫn chỉ còn 4 ô phải sửa (Bitrate, Keyframe, Profile, Tune); máy có card NVIDIA thì `obs-nen-hinh.ps1` tự đổi. Tiếng mixer chọn ngay ở Mic/Aux có sẵn, không thêm nguồn mới: thêm nguồn thì micro laptop vẫn lên live.

### 2026-12-26 (chiều) — T45: ảnh / video chiếu luôn + nút gỡ, ô link mới, Chỉnh giúp FreeShow bật luôn API

**Đã hoàn thành** (chi tiết ở mục T45 của kế hoạch):
- Thêm ảnh / video hoặc Thêm lại: chưa phát thì chiếu luôn, đang phát thì để ẩn + nút [Chiếu ngay]. Nút ✕ gỡ được cả khi đang chiếu. Mục Đã dùng có nút [Xoá].
- Link xem live nằm trong ô có biểu tượng sao chép.
- Chỉnh giúp FreeShow bật cả API, nằm gọn trong khung báo; đã chỉnh rồi thì không bắt chỉnh lại.
- Hướng dẫn .md + 2 PDF, chụp lại 3 ảnh.

**Trạng thái:** trên `dev`, chưa lên `main`. Đã thử mã server thật với FreeShow hồ sơ tạm và OBS riêng; chưa chạy trên hệ thống thật của Daniel (phải bấm lại biểu tượng), chưa thử với máy chiếu. `CLAUDE.md` có chỗ sửa chưa commit, chờ Daniel xem.

**Bước tiếp theo:** Daniel thử theo mục T42–T45. Hỏi Daniel gỡ `liveMonitor`. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** đang phát thì không tự chiếu ảnh vừa thêm (Daniel chọn), vì khung Xem live lúc đó chính là hình trên TV. Biết API của FreeShow bật hay tắt thì thử nối cổng 5506, không tin file cài đặt: FreeShow chỉ ghi file lúc thoát.
