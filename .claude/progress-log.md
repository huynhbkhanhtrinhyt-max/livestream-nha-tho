# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-18 (tối) — Thiết bị trình chiếu + FreeShow, Phòng phát, điện thoại làm camera, trang vào xem gọn, số trễ ms

**Đã hoàn thành:**
- Daniel chốt qua 4 lượt hộp câu hỏi (chi tiết ở `docs/KE-HOACH-TRIEN-KHAI.md` T12–T14). Làm liên tục, xong phần nào commit + báo phần đó.
- Agent Sonnet: trang vào xem gọn ~50% (TV giữ to), tự điền tên máy theo User-Agent, "Kiểm tra nhanh" hiện "trễ N ms" (`lib/player/latency.ts`). Commit `867ef49`.
- Agent Sonnet: kết nối FreeShow `server/src/services/freeshow/` (socket.io cổng Stage 5511, quét LAN /24, đọc slide theo layout refs, ảnh khung hình `STREAM_FRAME`). Thêm `socket.io-client`.
- Thiết bị trình chiếu: `lyricsService` + `projectors/{projectorRegistry,projectorStore,projectorDisplay}`; `shared/slideKind.ts` (luật tựa đề/lời/home/khác, thử trên show FreeShow + PowerPoint mẫu ở `Business/`); REST mới `PUT /api/lyrics/active`, `PUT|DELETE /api/lyrics/projectors/:id`, `PUT /api/lyrics/hidden`, `POST /api/lyrics/scan`; web `components/control/projector/*`, `components/overlay/*` (đơn vị cqw, dùng chung cho OBS và khung xem trước), `lib/chromaKey.ts`. Font tựa đề `@fontsource/playfair-display`.
- Thử thật với server tạm cổng 3001 (OBS trỏ cổng trống để không đụng OBS của anh): tự thấy FreeShow "Máy chính", laptop PowerPoint giả gửi slide nền xanh → tựa đề, lời 2 dòng, ẩn/hiện, cửa sổ nhỏ xoá nền xanh đều đúng (ảnh trong scratchpad). Review bằng agent code-reviewer, sửa 8 điểm.
- `npm test` 207 test, lint, build pass. Hướng dẫn chỉnh OBS trễ thấp: `docs/OBS-HUONG-DAN.md` mục 6. Commit `5712714`.
- Phòng phát (T13, commit `7348c48`): tab thứ 2 của `/dieu-khien` (máy tính: `ViewTabs`; điện thoại: tab thứ 5). Lưới cảnh có ảnh nhỏ (`GetSourceScreenshot` 1 hình/giây), bấm là lên sóng, chuyển cảnh Mờ dần/Cắt; bàn âm thanh (`InputVolumeMeters`, kéo -60..+6 dB, tắt tiếng, cảnh báo sắp rè/chưa nghe tiếng). `studioService` gắn sự kiện vào client OBS lúc tạo, WebSocket `role=studio`.
- Điện thoại làm camera (T14): agent Sonnet làm `cameraService`, `https/{tlsCert,cameraRoutes,httpsServer}`, `CameraPage`/`CameraViewPage`, `whipPublisher`, path MediaMTX `~^cam[1-8]$` (thử thật với MediaMTX tạm + Chromium camera giả: WHIP 201, xem lại được). Tôi nối: `liveCameras.ts` (cổng https 8443, `publishing` theo `mediamtxService.onlinePaths`), `cameraObs` (tự tạo cảnh "Điện thoại N" trong OBS), `CameraDialog` (mã QR `qrcode`), REST `POST/DELETE /api/cameras`, firewall `LiveStream-Camera`. Thử server tạm: thêm/xoá, trang https, mã sai → 404.

**Trạng thái hiện tại từng phần:**
- Server cổng 80 anh đang chạy vẫn là bản cũ; `web/dist` đã build bản mới → tắt/bật lại hệ thống để dùng.
- FreeShow: chưa thử lúc đang chiếu bài (cần người bấm chiếu; Claude không được dùng cổng Remote 5510). Ảnh khung hình FreeShow (Cửa sổ nhỏ / Toàn màn hình) chưa xác minh được.
- `data/projectors.json` trên máy dev để trống (đã xoá dấu vết máy thử).

**Bước tiếp theo (session sau nên làm gì):**
- Daniel thử thật: FreeShow chiếu 1 bài (lời tự động + ảnh khung hình), Phòng phát với OBS thật (tên chuyển cảnh, nguồn tiếng, ảnh nhỏ), điện thoại thật làm camera (Android + iPhone, cảnh trong OBS có hình + tiếng). OBS CEF không giải mã H264 thì bỏ `preferH264` (dùng VP8).
- Máy nhà thờ sau khi cập nhật phải chạy lại `open-firewall` (cổng 8443) và BẬT lại hệ thống (MediaMTX nạp path cam).
- Merge `dev` → `main` khi Daniel duyệt.

**Quyết định quan trọng & lý do:**
- FreeShow đọc qua cổng Stage (không cần cài gì trên laptop, không cần mật khẩu Remote). Phân loại slide bằng luật vì chạy offline, tức thì, đủ đúng với slide của hội thánh; sai thì "Ẩn slide này".
- Lớp lời trong OBS không làm nhoè được camera → dải tối ~65% mép trên mờ dần.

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
