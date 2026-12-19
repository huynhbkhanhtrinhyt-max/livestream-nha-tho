# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-19 (chiều) — Sửa biểu tượng Desktop, bỏ biểu tượng CẬP NHẬT, 2 PDF hướng dẫn có ảnh

**Đã hoàn thành:**
- Daniel báo: cài mới từ GitHub chỉ thấy biểu tượng trong C:\LiveStream, Desktop không có dù cửa sổ báo đã tạo. Nguyên nhân khả dĩ: bộ cài (Admin) chỉ ghi Desktop chung. `tao-bieu-tuong.ps1` giờ ghi Desktop của chủ `explorer.exe` (đọc `HKU\<SID>\...\Shell Folders`), làm mới Desktop (SHChangeNotify), kiểm lại, xoá .lnk cũ của bộ cài ở Desktop chung (chỉ file trỏ vào `scripts\`), không còn tạo CẬP NHẬT PHẦN MỀM (Daniel duyệt).
- Bộ cài: dòng Bước 8 ghi 2 nơi, Việc tiếp theo nhắc thư mục dự phòng (Daniel chọn). Câu lỗi cập nhật trỏ `scripts\Cap-nhat.cmd`.
- `docs/pdf/` 2 PDF có ảnh (OBS Settings/Properties chụp bằng UI Automation rồi Cancel; FreeShow; web dữ liệu giả). FreeShow 1.6.8 ghi **New layout** (không phải New stage): đã sửa .md.

**Trạng thái hiện tại từng phần:**
- Build/test (281)/lint pass. Script parse 0 lỗi; thử `tao-bieu-tuong.ps1 -Desktop <thư mục tạm>` + dò Desktop người dùng (OneDrive) đúng. Chưa chạy bộ cài trọn trên máy sạch.

**Bước tiếp theo (session sau nên làm gì):**
- Daniel cài lại bằng Cai-dat.cmd → kiểm biểu tượng Desktop. Thử thật cập nhật trên web, BẬT khi OBS đang mở.

### 2026-12-19 (trưa) — Cập nhật từ trang điều khiển, tự dọn tiến trình khi Bật/Cập nhật, hướng dẫn mới

**Đã hoàn thành:**
- Daniel chốt qua hộp câu hỏi: mục Cập nhật có kiểm bản mới; luôn đóng OBS rồi mở lại; mẫu hướng dẫn ✓/⚠ + link tải OBS/FreeShow chính thức + mô tả Disable hardware acceleration; viết lại 2 file, gộp OBS.
- Server: `services/updateService.ts` (+ test), `lib/updater.ts` (git + mở `cap-nhat.ps1 -TuWeb` qua `cmd /c start`), `GET/POST /api/update`, `/api/status` có `version`.
- Web: `settings/UpdateSection.tsx`, `UpdatingScreen.tsx`, `realUpdateService`/`mockUpdateService` (`?update=latest|offline`), toast "Đã cập nhật xong" sau khi tải lại.
- Script: `lib/don-tien-trinh.ps1` (`Clear-LiveProcesses`, `Stop-Obs`, `Test-LiveStreaming`), `bat-he-thong-live.ps1 -KhongMoTrang`, `cap-nhat.ps1 -TuWeb`, `tao-bieu-tuong.ps1` thêm biểu tượng trong thư mục phần mềm.
- Docs: HUONG-DAN-CAI-DAT, HUONG-DAN-SU-DUNG viết lại; README hướng dẫn nhanh; OBS-HUONG-DAN.md xoá (đã gộp). Merge dev → main theo yêu cầu Daniel.

**Trạng thái hiện tại từng phần:**
- Build/test (281)/lint pass. Luồng cập nhật thử trên dữ liệu giả (ảnh chụp). Hàm dọn tiến trình chỉ thử phần đọc (máy dev đang chạy OBS + hệ thống live), chưa thử phần tắt.

**Bước tiếp theo (session sau nên làm gì):**
- Thử thật trên máy nhà thờ: BẬT khi OBS đang mở; cập nhật trên web khi main có commit mới.

**Quyết định quan trọng & lý do:**
- Cửa sổ cập nhật mở qua `cmd /c start` để không là tiến trình con của server (stop-all dùng taskkill /T sẽ tắt nhầm).
- Trang web biết cập nhật xong khi `/api/status` tắt rồi trả lời lại (phiên điều khiển mất sau khi server bật lại nên không dùng API cần token).

### 2026-12-19 (sáng) — Sửa trình chiếu PowerPoint/FreeShow, dải nền mờ cho lời, QR link xem live

**Đã hoàn thành:**
- Daniel chốt qua 2 lượt hộp câu hỏi (T16): bố cục đổi chỗ thẻ, cỡ lời 3cqw, QR nhỏ bên phải, dải nền mờ kiểu slide.
- Đo FreeShow thật (192.168.1.27, 1.6.x): `OUT` tới trước, ảnh `STREAM_FRAME` (nhị phân, 1280×675) tới ~0,2–1,1 giây sau theo hiệu ứng chuyển, rồi **ngừng** (chỉ gửi khi màn hình đổi). Server cũ bỏ ảnh < 0,8 giây + chặn 500 ms → nhiều slide không có ảnh, hết 1,5 giây thì ẩn = "chỉ slide đầu, bật tắt".
- `freeshowConnection`: giữ ảnh mới nhất, báo khi im 250 ms (tối đa 1 giây/lần với nền video); `freeshowJpeg.ts` tách ra. `projectorRegistry` nhận mọi ảnh của slide hiện tại; `IMAGE_GRACE_MS` 3 giây.
- `chromaKey.ts` tách nền kiểu "độ đục nhỏ nhất" theo màu nền tìm được → hộp đen mờ trên nền xanh giữ lại.

- (Trưa) Máy chiếu HDMI đen = do FreeShow (đọc mã nguồn: Stage có ô **Current output** → `createCaptureSurface` dựng cửa sổ ẩn chụp bằng GPU rồi cửa sổ HDMI lấy hình từ đó, hỏng trên máy này). Cách chữa: FreeShow 1.6.8 bật **Settings → Other → Disable hardware acceleration** + thêm lại ô Current output. Daniel làm xong: máy chiếu vẫn có hình, server nhận ảnh từng slide ~0,3–0,7 s sau khi bấm, hình live không tắt.
- Khi đó FreeShow gửi ảnh liên tục ~16 ảnh/giây: `freeshowConnection` bỏ ảnh y hệt ảnh vừa báo (slide mới thì luôn báo lại, vì điệp khúc lặp có ảnh giống hệt).

**Trạng thái hiện tại từng phần:**
- FreeShow Toàn màn hình/Cửa sổ nhỏ chạy được trên server thật (đo bằng WS overlay + `/api/slide-image.jpg`).
- Nút "BẬT HỆ THỐNG LIVE" khi server đang chạy chỉ bỏ qua, không nạp code mới (Daniel tưởng đã bật lại). Chưa sửa.

**Bước tiếp theo (session sau nên làm gì):**
- Daniel xem trên TV/OBS: slide FreeShow đổi theo, không bật tắt; máy chiếu HDMI vẫn ổn sau vài bài.
- Ghi vào `docs/OBS-HUONG-DAN.md`/hướng dẫn: máy FreeShow phải bật "Disable hardware acceleration" + ô Current output.

**Quyết định quan trọng & lý do:**
- Lấy ảnh "khi FreeShow ngừng gửi" thay vì "sau X giây": không phụ thuộc độ dài hiệu ứng chuyển slide của từng máy.
