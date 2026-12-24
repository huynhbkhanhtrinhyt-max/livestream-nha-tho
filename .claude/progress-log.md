# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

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

### 2026-12-24 (tối) — Đêm lễ: phát 18:16–21:08 không mất hình, ghi biên bản lỗi

**Đã hoàn thành:** theo dõi cả buổi bằng nhật ký; biên bản lỗi ở `docs/NHAT-KY-LOI-2026-12-24.md` (10 lỗi máy chính, 5 lỗi máy thử, 9 đề nghị sửa); đo độ trễ link xem từ xa và lập kế hoạch T36.

**Trạng thái:** chưa sửa code nào từ các lỗi này. `main` = `8d1089c`.

**Bước tiếp theo:** Daniel duyệt mục C trong biên bản, ưu tiên C1–C3 (TV TCL). Hết ngày 25/12: hỏi Daniel rồi gỡ `liveMonitor` (cách gỡ ở đầu file đó).

**Quyết định quan trọng & lý do:** nhật ký không thấy được lời qua HDMI và hình đứng trên TV, nên đừng kết luận 2 phần này chỉ từ nhật ký.

### 2026-12-24 (trưa) — T35: cửa sổ điều khiển giống phần mềm, theo dõi buổi lễ, link xem từ xa

**Đã hoàn thành** (Daniel chốt qua hộp câu hỏi):
- Chặn phím tắt trình duyệt, chuột phải, Ctrl + lăn chuột, thả file ở `/dieu-khien`. Ctrl+W và thả nhầm file trước đây làm mất màn hình điều khiển (đang phát thì 10 giây sau tự dừng). Đã thử trên bản dựng bằng Edge riêng.
- `liveMonitor.ts`: máy nhà thờ cập nhật xong là tự gửi nhật ký đã mã hoá qua ntfy.sh về máy Daniel. Đã thử thật gửi → nhận → giải mã. Trước đây nhật ký bị ghi đè mỗi lần bật lại.
- `/init`: sửa chỗ CLAUDE.md, mock-strategy lệch với code. 706 test pass.

- **Đợt 2, link xem từ xa** (tối đa 5 người, duyệt hoặc mật khẩu, cho thoát, đổi link) trong thẻ FB/YT. Đã thử thật qua internet bằng Edge + máy chủ hình riêng: có hình + tiếng, đổi 480p / 720p / 1080p giữa chừng được, từ internet không vào được `/dieu-khien` và API. Chưa thử iPhone/Android thật, chưa thử 5 người cùng lúc. 721 test pass.

- Ô tên ở trang xem từ xa: ví dụ đổi từ "Cô Hoa" thành "Nguyễn Văn A" (Daniel yêu cầu 17:50).
- **Chờ Daniel duyệt sau lễ:** TV TCL (trình duyệt BrowseHere) xem được, nhưng tự nhận là iPad nên bị coi là điện thoại và xem bản 480p. Tạm tránh bằng `/?quality=high`; sửa hẳn ở `detectDevice.ts` (nhận ra `tclwebkit` / `TCL/`).

**Trạng thái hiện tại từng phần:** giao diện máy dev dựng lại 13:36, server còn chạy bản `f840903` tới khi Daniel bấm biểu tượng. Nhật ký OBS máy dev 12:19–12:57 có ~200 lỗi giải mã camera USB (dây chập chờn như sáng nay).

**Bước tiếp theo:** thử link xem từ xa trên điện thoại thật; dựng lại PDF hướng dẫn sử dụng (mới sửa file .md, mục 3.0). Sau lễ: gỡ phần theo dõi (cách gỡ ở đầu `liveMonitor.ts`).

**Quyết định quan trọng & lý do:** thấy lỗi thì báo Daniel lỗi gì trước, đồng ý mới sửa và đưa lên `main`; sau 18:45 ngày 24/12 không tự đẩy `main`. Kho code công khai nên nhật ký phải mã hoá bằng khoá công khai, không giấu được mã kênh trong code.
