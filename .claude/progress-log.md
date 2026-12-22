# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-22 (tối, lần 2) — T25: hộp Sửa màn chờ (video, logo, từng dòng chữ, đếm ngược)

**Đã hoàn thành:**
- `shared/standby.ts` (`StandbyLook`), `standbyService` + `standbyVideoService` (ffmpeg → H264, ưu tiên thấp, chụp ảnh nền), `/api/standby-video`, `/api/standby-logo`; kiểu chữ qua `PUT /api/settings {standby}`. Dòng phụ nhập bằng bản cũ vẫn giữ.
- Web: `StandbyDialog` + thẻ gọn; `StandbyScreen` dùng chung cho mọi máy, cỡ chữ theo khung (`lib/standbyLayout.ts`): TV 1920×1080 chữ to hơn trước, đúng như khung xem thử.
- Sửa lỗi điện thoại cầm dọc không hiện nền đã tải lên.
- Thử FFmpeg thật: HEVC 4K60 10-bit 8 giây chuyển hết 13 giây; video dọc không tiếng; file hỏng báo lỗi và giữ video cũ. Playwright dữ liệu giả: không lỗi console.

**Trạng thái hiện tại từng phần:**
- `web/dist` chưa dựng lại vì hệ thống live trên máy dev đang chạy. Chưa thử trên TV thật, chưa thử video iPhone HDR thật (màu có thể nhạt).

**Bước tiếp theo:** tắt hệ thống live → cập nhật → thử T24 + T25 trên TV.

**Quyết định quan trọng & lý do:** đang phát sóng thì từ chối đổi video (chuyển video làm máy nặng); giới hạn 5 phút vì mỗi TV tải cả file qua wifi.

### 2026-12-22 (tối) — T24: mờ dần khi đổi nguồn, hướng dẫn trình chiếu gom vào dấu ?, cảnh _HDMI tự thêm / tự gỡ

**Đã hoàn thành:**
- `/init`: CLAUDE.md thêm cách thêm API/trường dashboard, bẫy `requireControl` theo tiền tố, lệnh test theo tên kèm file.
- Mờ dần không thấy khác Cắt ngay vì OBS chỉ chạy chuyển cảnh khi đổi CẢNH, Daniel đổi NGUỒN trong 1 cảnh. `services/sourceFade.ts`: gắn tạm bộ lọc `color_filter_v2`, đổi độ mờ từng khung hình bằng lô lệnh SerialFrame, luôn gỡ bộ lọc; lỗi thì cắt ngay. Thử OBS 33 thật trong cảnh tạm không lên sóng: ~0,3 giây, đều, cả 2 chiều; đã gỡ cảnh tạm.
- Kiểu chuyển thành cài đặt `transition` (mặc định `fade`, `settings/TransitionField`); bỏ `PUT /api/studio/transition` và `StudioState.transition`.
- Thẻ Thiết bị trình chiếu: `HoverHelp` + `ProjectorHelp` (rê chuột / chạm), trên thẻ chỉ còn nút và tình trạng; cách lấy chữ thành Select.
- `obsHdmiRemove.ts`: chọn Mạng nội bộ thì gỡ hết cảnh `_HDMI`; đang chọn Dây HDMI thì OBS vừa nối là tự thêm.
- Hướng dẫn .md + HTML, chụp lại 8 ảnh, dựng 2 PDF; rules cập nhật. 495 test, tsc, lint pass.

**Trạng thái hiện tại từng phần:**
- `web/dist` chưa dựng lại (hệ thống live trên máy dev đang phát, bản cũ 58c3643).
- Chưa thử với OBS thật: gỡ / dựng lại cảnh `_HDMI` khi chuyển nguồn slide; mờ dần với camera, điện thoại thật.

**Bước tiếp theo (session sau nên làm gì):**
- Tắt hệ thống live → cập nhật / `npm run build` → bật lại → thử T24.
- Còn chú thích cũ nhắc "Phòng phát" trong code và `kiem-tra-he-thong.md` (thiếu cổng 8443, đòi OBS_WS_PASSWORD): chưa sửa, chờ Daniel.

**Quyết định quan trọng & lý do:**
- Mọi hướng dẫn của thẻ nằm trong 1 dấu ? cạnh tên thẻ, không để trên thẻ (Daniel chốt, cho gọn).
- Không dùng Studio Mode của OBS để mờ nguồn: sẽ đổi màn hình OBS của người vận hành.

### 2026-12-22 (chiều) — T23: bỏ tab Phòng phát, sửa lỗi OBS không nhận hình điện thoại, tắt hệ thống xoá hẳn điện thoại

**Đã hoàn thành:**
- `/init`: CLAUDE.md sửa 7 chỗ lệch code (đã thử: đọc `services/obsPreview.ts` thì `streaming-pipeline.md` tự nạp; `scripts/lib/common.ps1`; ping ngắt sau 2 lần; validate + mã `ServiceError`; bộ cài; MediaMTX v1.22.1), commit riêng 38f76fb.
- Lỗi OBS không nhận hình điện thoại (đọc log MediaMTX + hỏi OBS đang chạy, chỉ đọc): "Điện thoại 1" thêm bằng bản 21/12 nên nguồn nằm trong cảnh riêng kiểu cũ; cảnh đó bị xoá trong OBS ~12:30 → mất nguồn; 12:34 điện thoại gửi hình nhưng OBS không còn nguồn nào đọc `cam1`, server chỉ thêm lại khi OBS nối lại. Sửa: `liveCameras.syncObs` (gọi từ `mediamtx.onChange`) thêm nguồn (ẩn) vào cảnh đang phát khi điện thoại vừa bắt đầu gửi hình (`cameraObs.ensure(…, toScene)`).
- Bỏ tab Phòng phát (Daniel chốt qua hộp câu hỏi, giữ Chuyển cảnh): `SoundButton` (Popover shadcn) = nghe trên máy này + `AudioMixer`; `TransitionButtons` dưới nút cảnh; `sources/AddSourceButtons` ([Mở Chrome cho live] cạnh [Điện thoại làm camera]); điện thoại còn 4 tab. Xoá `StudioView`, `MobileStudioTab`, `SceneGrid` và `studio:thumbs` (OBS khỏi chụp ảnh mọi cảnh mỗi giây).
- Mỗi buổi live bắt đầu sạch (Daniel chọn "xoá hẳn điện thoại"): `services/sessionCleanup.ts` gỡ nguồn `Điện thoại N (camera)`, cảnh kiểu cũ chỉ còn lớp tự động, `Chrome cho live`; Tắt hệ thống gọi `endSession` trước khi tắt MediaMTX; bật lại thì `createLiveCameras` xoá điện thoại sót, lần nối OBS đầu chạy `cleanObs`.
- Bug phát hiện thêm (Daniel chọn Fix luôn): lớp Lời bài hát bị xoá trong OBS giữa buổi thì `obsOverlay` tự thêm lại (`SceneItemRemoved`/`InputRemoved`, gom loạt sự kiện 300 ms).
- Câu hướng dẫn HDMI rõ hơn: card thu thêm bằng Video Capture Device (ô Device chọn card thu); Image Slide Show chỉ chiếu ảnh có sẵn, không nhận HDMI (Daniel hỏi, điều Daniel nói chưa đúng).
- QA (agent qa-tester, Playwright, dữ liệu giả, 1366/1440/390): đạt 5/6, không lỗi console. Lỗi do lần sửa này: bảng âm thanh tràn đáy màn hình điện thoại (390×844; 360×640 lật lên mất tiêu đề) → sửa: cao tối đa = chỗ trống Radix tính (`--radix-popover-content-available-height`, chừa 8px), cuộn trong bảng; kiểm lại 4 cỡ đều nằm trọn.
- Hướng dẫn sử dụng .md + HTML, chụp lại 6 ảnh (dữ liệu giả; `am-thanh.png` thay `phong-phat.png`), sửa vị trí số tròn (cả hướng dẫn cài đặt), dựng lại 2 PDF; rules (design-system, ws-protocol, mock-strategy, streaming-pipeline), CLAUDE.md. Đã push `dev` + `main` (15d3ace).
- Sau đó, 2 bug phát hiện thêm (Daniel chọn fix cả 2): lớp / cảnh phụ `_HDMI …` bị xoá trong OBS thì tự dựng lại (`services/obsHdmiWatch.ts` → `hdmiService.refreshObs`); thẻ Thiết bị xem live đưa lên dưới Link (b201569) rồi Daniel đổi lại thứ tự cũ (Thiết bị trình chiếu ở trên): lấy lại `ControlDashboard.tsx` + 3 ảnh + 2 PDF từ 15d3ace. 487 test, tsc, lint, build pass; bản dựng không có cú pháp mới hơn Chrome 79.

**Trạng thái hiện tại từng phần:**
- Chưa thử bản mới với OBS thật: hệ thống live trên máy dev đang chạy bản cũ từ 12:29, không tự tắt/bật lại.
- Máy dev: cảnh "Scene" đang thiếu lớp Lời bài hát (bị xoá trong OBS); bản mới bật lên tự thêm lại.

**Bước tiếp theo (session sau nên làm gì):**
- Bật lại hệ thống live (máy dev rồi máy nhà thờ: Cài đặt → Cập nhật), thử theo mục T23 trong kế hoạch.

**Quyết định quan trọng & lý do:**
- Tắt hệ thống = xoá hẳn điện thoại, link cũ hết dùng (Daniel chọn, thay vì giữ link và chỉ gỡ nguồn).
- Giữ Chuyển cảnh dù bỏ tab Phòng phát (Daniel chọn).
- Lớp tự động (Lời bài hát, `_HDMI …`) bị xoá thì tự thêm lại: muốn ẩn lời thì bấm Tắt ở thẻ Thiết bị trình chiếu, không xoá trong OBS.
- Cột phải giữ Link → Thiết bị trình chiếu → Thiết bị xem live → FB/YT (Daniel đổi lại sau khi thử): laptop 1366×768 phải cuộn mới thấy Thiết bị xem live, có chủ đích (ghi trong design-system để QA khỏi báo lại).
