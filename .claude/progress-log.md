# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-22 (tối, lần 3) — Sửa gấp trang điều khiển kẹt "Đang tải…" + T26: đóng Chrome thì gỡ nguồn khỏi OBS

**Đã hoàn thành:**
- Sự cố trước tổng duyệt: trang điều khiển kẹt "Đang tải…". Nguyên nhân: 18:34 hệ thống bật lại bằng code T25 nhưng `web/dist` là bản 14:10, dashboard khác schema nên web bỏ mọi tin nhắn. Sửa: dựng lại web (không tắt server/OBS), mở thử trang thật thấy OBS sẵn sàng + hình xem trước.
- T26: `services/liveChromeWatch.ts` + `isProfileInUse` (`lib/chrome.ts`) + `obsSources.restoreBefore`. Thử Chrome thật với OBS giả: mở 2 cửa sổ không gỡ nhầm, đóng hết ~1,1 giây thì gỡ. 528 test, tsc, lint pass.

**Trạng thái hiện tại từng phần:**
- T26 chỉ có tác dụng sau khi bật lại hệ thống live. Chưa thử gỡ nguồn với OBS thật.
- Hướng dẫn sử dụng .md + HTML đã sửa, chưa dựng lại PDF.

**Bước tiếp theo:** thử T26 với OBS thật; dựng lại PDF; hỏi Daniel có cho biểu tượng Live Nhà Thờ tự dựng lại web khi web cũ hơn code không.

**Quyết định quan trọng & lý do:** Daniel chốt: đóng Chrome lúc đang chiếu thì chiếu lại nguồn trước (TV không đen); Daniel tự bật lại hệ thống.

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
