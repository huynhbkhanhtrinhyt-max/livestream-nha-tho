# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-25 (sáng) — Lễ sáng Giáng sinh: phát 8:15–10:22 không mất hình, ghi biên bản

**Đã hoàn thành:** theo dõi cả buổi bằng nhật ký; biên bản ở `docs/NHAT-KY-LIVE-2026-12-25.md` (9 mục gặp trong buổi, 3 đề nghị sửa mới D1–D3).

**Trạng thái:** chưa sửa code nào từ buổi này. Máy nhà thờ đã chạy bản T37. `CLAUDE.md` trên máy dev có 7 chỗ sửa từ `/init` chưa commit, chờ Daniel xem.

**Bước tiếp theo:** Daniel duyệt mục C trong biên bản, ưu tiên C8 (báo tiếng im trước khi phát, bị hai buổi liền). Hỏi Daniel rồi gỡ `liveMonitor` + dừng script nhận nhật ký.

**Quyết định quan trọng & lý do:** chưa kết luận vì sao TV thứ hai rời lúc 9:30, nhật ký không phân biệt được người tắt TV với TV tự thoát.

### 2026-12-25 (khuya) — T37: tự chọn card NVIDIA, Note thẻ Xem live, đưa lên `main`

**Đã hoàn thành** (Daniel chốt qua hộp câu hỏi):
- Bật hệ thống là tự cho OBS nén bằng card NVIDIA nếu đang nén bằng CPU (`lib/obs-nen-hinh.ps1`).
- Thẻ Xem live: chỉ dòng link điện thoại là Note in nghiêng.
- Kiểm đường TV với hình nén bằng card NVIDIA: 1 Smart TV thật xem 1080p tốt lúc 00:26; giả lập TV LG (HLS) và TCL (WebRTC) 30 hình/giây, 0 khựng. 704 test pass.

**Trạng thái:** `dev` và `main` cùng bản. Máy nhà thờ vẫn ở bản đêm lễ cho tới khi có người bấm Cập nhật.

**Bước tiếp theo:** cập nhật máy nhà thờ lúc không có lễ, thử TV LG và TV TCL thật. Hình lạ trên TV thì đặt `OBS_NVENC=0` trong `.env`, chọn lại x264 trong OBS. Hết ngày 25/12 hỏi Daniel rồi gỡ `liveMonitor`.

**Quyết định quan trọng & lý do:** hỏi `obs-nvenc-test.exe` thay vì xét tên card, vì có card NVIDIA không nén được H.264, chọn bừa là không phát được.

### 2026-12-24 (khuya, sau lễ) — T37: sửa lỗi Daniel thấy trong đêm lễ, xem từ xa 50 người, TV đứng hình

**Đã hoàn thành** (Daniel chốt qua hộp câu hỏi, chi tiết ở mục T37 của kế hoạch):
- Lớp trình chiếu trong OBS luôn vừa khung + khoá; cửa sổ nhỏ sát 4 góc; bỏ đọc chữ trên hình và nút Ẩn slide này; note FreeShow / PowerPoint; file đổi tên `live-powerpoint.cmd`.
- Xem từ xa 50 người, 1080p, bật/tắt duyệt (mặc định vào thẳng), trễ còn ~4 giây.
- TV TCL: tái hiện được cảnh hình đứng mà tiếng vẫn chạy; giờ tự nối lại sau 8 giây (C1–C3).
- `/init`: CLAUDE.md thêm phần xem từ xa, bỏ hạn chót, luật OBS tự nạp theo glob.

- Biểu tượng trong thư mục code tự nhận code mới, dựng lại và khởi động lại (`lib/ban-moi.ps1`, chỉ nhánh khác `main`).

**Trạng thái hiện tại từng phần:** máy dev đã chạy bản mới từ 23:28; với OBS thật, lớp trình chiếu tự về vừa khung. Chưa thử TV TCL thật, link qua internet thật. Cửa sổ nhỏ giữ khe 1,2% (Daniel xem trên máy thật: tốt rồi). Xem từ xa chuyển sang nối thẳng WebRTC (đã thử qua link thật từ máy này, chưa thử 4G); OBS máy dev đổi sang NVENC, cài đặt cũ ở `data/sao-luu-obs-24-12/`.

**Bước tiếp theo:** Daniel thử theo mục T37. Đo mạng tải lên của nhà thờ. Hết ngày 25/12 hỏi Daniel rồi gỡ `liveMonitor`.

**Quyết định quan trọng & lý do:** xem từ xa luôn mặc định 1080p dù 50 người cần ~185 Mbps tải lên (Daniel chọn, đã được báo trước); đông quá thì người vận hành tự hạ độ nét.
