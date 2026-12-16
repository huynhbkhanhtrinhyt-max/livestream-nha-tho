# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-16 (trưa) — Hướng dẫn PDF cho nhà thờ; sửa bộ cài: FFmpeg không qua winget, font cửa sổ

**Đã hoàn thành:**
- `main` = `dev` (`db1133e`) theo duyệt của Daniel. Hướng dẫn PDF 29 trang ở `Business/guide/` (gitignore): bìa ghi tay, A cài đặt, B mỗi buổi lễ, C sự cố, trang tóm tắt; nguồn HTML + `build.mjs` (Playwright, 2 lượt để điền mục lục). Đang tách thêm 2 bản ngắn (cài đặt / sử dụng) theo yêu cầu Daniel.
- Daniel cài thử máy khác theo hướng dẫn, bộ cài dừng ở bước 1: winget (quyền Admin) từ chối cài FFmpeg vì máy đã có FFmpeg cài kiểu user scope (*not permitted from an administrator context on packages installed within the user scope*). Chữ tiếng Việt trong cửa sổ hiện ô vuông.
- Sửa: `scripts/tai-ffmpeg.ps1` mới (FFmpeg 9.1 essentials từ GitHub GyanD vào `ffmpeg\bin`, gitignore; có ffmpeg rồi thì bỏ qua); bộ cài gọi ở bước 4, CẬP NHẬT PHẦN MỀM cũng gọi; `common.ps1` thêm `ffmpeg\bin` vào PATH và `Set-ConsoleFont` (Consolas) trong `Initialize-Log`; bộ cài mở lại quyền Admin qua `cmd.exe`.
- Đã thử: bản essentials có RTSP vào/ra, giải mã Opus, mã hoá AAC, FLV, RTMP/RTMPS; `tai-ffmpeg.ps1` tải 15 giây, chạy lại thì bỏ qua; cửa sổ PowerShell trước Lucida Console → sau Consolas, cửa sổ qua cmd là Consolas ngay; cú pháp PS 5.1 không lỗi.

**Trạng thái hiện tại từng phần:**
- Bản sửa bộ cài nằm trên `dev`. Máy nhà thờ tải `cai-dat.ps1` từ `main` nên **cần Daniel duyệt merge `dev` → `main`** rồi bấm đúp lại `Cai-dat.cmd`.
- Chưa thử bộ cài trọn vẹn trên máy sạch (máy Daniel đang cài là lần thử đầu).

**Bước tiếp theo (session sau nên làm gì):**
- Theo dõi lần cài lại trên máy đó; lỗi tiếp thì xin ảnh chụp và `C:\LiveStream\logs\cai-dat.log` (hoặc `%TEMP%\livestream-cai-dat.log` nếu dừng trước bước 2).

**Quyết định quan trọng & lý do:**
- FFmpeg tải vào thư mục phần mềm (giống MediaMTX), không qua winget, không sửa PATH của Windows: không phụ thuộc phạm vi cài của winget hay tài khoản Windows nào chạy.

### 2026-12-16 (sáng, lần 2) — Nhiều máy cùng điều khiển, Cài đặt trên web, câu có sẵn, trình chiếu PowerPoint, T5 thật, T9, T10

**Đã hoàn thành:**
- Daniel chốt qua 3 lượt hộp câu hỏi (đều chọn phương án khuyến nghị, riêng slide tựa đề: hiện 2 dòng như lời; trang home: ẩn). Chi tiết ở `docs/KE-HOACH-TRIEN-KHAI.md` mục "Thay đổi" 16/12 (sáng, lần 2).
- Nhiều máy cùng điều khiển (`controlLock` nhiều phiên, "Cho thoát" cho máy chính). Cài đặt trên web (`settingsService`, `data/settings.json`): stream key FB/YT, chữ màn chờ, mật khẩu OBS (tự đọc cấu hình OBS). Câu chữ chạy có sẵn thêm/xoá.
- Trình chiếu PowerPoint: `scripts/gui-loi-bai-hat.ps1` (server phát thành `/gui-loi-bai-hat.cmd`), `lyricsService` (4 chế độ, nhận trang home, giữ ảnh cũ tối đa 1,5 s), `obsOverlay` (Browser Source trong mọi cảnh), trang `/loi-bai-hat`.
- T9 thật (`testPlayback` + `POST /api/devices/report`). T10 script do 1 agent viết (bộ cài, BẬT HỆ THỐNG LIVE, CẬP NHẬT, 4G, biểu tượng) + tài liệu cài đặt.
- Thử thật trên máy anh (server thử ở cổng 3000, không đụng server cổng 80 anh đang chạy): OBS 33 đổi cảnh / dừng / phát lại đúng; 2 trình duyệt cùng điều khiển, cho thoát được; Cài đặt đổi chữ màn chờ → `/api/status` đổi ngay; PowerPoint của anh (file trong `Business/ppt`) → lời 2 dòng / slide góc / cả slide hiện đúng trong hình OBS (chụp bằng `GetSourceScreenshot`), trễ ~0,8 s; trang home (ảnh phủ slide) bị ẩn ở Chỉ lời; `/kiem-tra` WebRTC 0,8 s, HLS 2 s.
- Agent `code-reviewer`: không lỗi nghiêm trọng; đã sửa 4 điểm (ảnh slide cũ, ô máy chủ nhận cả key, che key cũ trong log ffmpeg, biểu tượng ở Desktop chung).
- `npm run build`, `npm run lint`, `npm test` (143 test) pass.

**Trạng thái hiện tại từng phần:**
- Thử xong thì đã gỡ lớp "Lời bài hát (tự động)" khỏi OBS của anh (lớp đó trỏ tới server thử cổng 3000), đóng file PowerPoint đã mở để thử, dừng mọi tiến trình thử. `data/settings.json` để trống như chưa nhập.
- Server cổng 80 anh đang chạy vẫn là **bản cũ** (chưa có tính năng mới) cho tới khi tắt/bật lại hệ thống.
- T8 YouTube thật, đăng nhập PIN bằng điện thoại thật, bộ cài trên máy sạch: chưa thử.

**Bước tiếp theo (session sau nên làm gì):**
- Anh tắt/bật lại hệ thống để chạy bản mới → bấm "Thêm vào OBS" → thử trình chiếu bằng laptop thật qua wifi, thử điện thoại nhập PIN cùng điều khiển, dán key YouTube.
- Merge `dev` → `main` khi anh duyệt, rồi thử `Cai-dat.cmd` trên máy sạch (T10) và T11.

**Quyết định quan trọng & lý do:**
- Lời/slide đưa vào hình bằng Browser Source của OBS (không phải lớp phủ web trên TV) để TV lẫn Facebook/YouTube đều có.
- Lấy chữ bằng PowerPoint COM thay vì HDMI + nhận dạng chữ: đúng dấu 100%, không cần capture card. Ảnh slide xuất bằng `Slide.Export` 1080p (~270 KB).
- Trang home nhận bằng "ảnh phủ ≥ 1/2 slide" hoặc chữ kiểu bìa chương trình, không dùng ảnh nền (1 slide tựa đề bài hát của anh có ảnh nền).

### 2026-12-16 (sáng) — Code T4–T8: player thật, khoá điều khiển, OBS, chữ chạy, FB/YT + Internet

**Đã hoàn thành:**
- T4: `web/src/lib/player/` (WHEP, HLS bằng `hls.js/light` tải khi cần, watchdog 6 s / 15 s, nút "Bấm để xem", số đo Kiểm tra nhanh bằng `getStats` + Web Audio). Khung Xem live trên trang điều khiển phát thật, không bị tính là thiết bị xem.
- T7: `controlLock` (PIN hash + `timingSafeEqual`, 30 s, cùng IP thì thay phiên), giới hạn 5 lần sai/phút, `requireControl`, `GET /api/control/session`, `hub.revokeControl`, tắt hệ thống (FB/YT → MediaMTX → server). Web: `lib/api.ts` + `realControlService.ts`.
- T5: `obsService` (+ `obsClient`, `obsStatus`): tự nối lại 3 s, phân biệt OBS tắt / đang mở / chưa bật WebSocket / sai mật khẩu; bắt đầu phát chờ OBS báo đã phát.
- T6: `tickerService` (tự ẩn, TV vào giữa chừng chạy 1 lượt). T8: `restreamService` (+ che stream key), `internetService`.
- Server nối ở `server/src/liveServer.ts`; `index.ts` chỉ mở cổng/tắt.
- Máy dev: cài ffmpeg 9.1 (winget, đúng lệnh trong tài liệu). Tạo `.env` (không commit) có sẵn mật khẩu WebSocket lấy từ cấu hình OBS của anh.
- Thử thật trên máy dev (MediaMTX chỉ localhost + luồng mẫu ffmpeg + Chromium tự động): WebRTC/HLS có hình + tiếng, tắt/bật luồng tự về màn chờ / tự phát lại; trang điều khiển thấy 2 thiết bị đang xem, chữ chạy hiện/ẩn trên TV, Internet: Tốt; đẩy luồng tới máy chủ RTMP giả chạy/thử lại/dừng đúng; Tắt hệ thống tắt hết tiến trình.
- `npm run build`, `npm run lint`, `npm test` (106 test) pass.

**Trạng thái hiện tại từng phần:**
- T4, T6, T7 xong (phần máy khác nhập PIN mới có test tự động, chưa thử bằng điện thoại thật).
- T5: OBS 33 của anh đang tắt WebSocket (cổng 4455 chưa mở) nên chưa thử bắt đầu/dừng phát, đổi cảnh thật; trang báo đúng lỗi + cách sửa.
- T8: chưa có stream key YouTube trong `.env` nên chưa thử YouTube Studio thật.

**Bước tiếp theo (session sau nên làm gì):**
- Khi anh bật WebSocket OBS + đặt Stream = WHIP + dán key YouTube: thử mốc 2–3 (OBS từ trang web, YouTube Studio có hình), xác nhận thứ tự cảnh `sceneIndex` khớp danh sách trong OBS.
- T9 `/kiem-tra` thật, T10 bộ cài 1 chạm.

**Quyết định quan trọng & lý do:**
- Đăng nhập lại từ cùng IP thay phiên cũ: tải lại trang hoặc React StrictMode (dev) không bị báo "máy khác đang giữ".
- Mức tiếng điện thoại đo bằng Web Audio vì `audioLevel` của WebRTC = 0 khi đang tắt tiếng (đã kiểm trên Chromium + Edge).
- Lỗi FB/YT trên UI chỉ giữ dòng cuối của ffmpeg (đã che key), log giữ 5 dòng.
