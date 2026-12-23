# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-23 (tối) — T27: sửa lỗi buổi thử ở nhà thờ 22/12 (TV LG đen, hình giật, lộ nền, FreeShow trễ dồn)

**Đã hoàn thành:**
- FreeShow qua mạng: `freeshowPoll.ts` hỏi `REQUEST_PROGRESS` (0,8 KB) thay cho `OUT` mỗi giây (kéo ảnh nền 200–860 KB cho mọi máy). Đo với laptop trình chiếu thật: trước khi sửa trễ thường 1,6 giây, có lúc 9 giây khi bấm nhanh (lúc đó có thêm bộ đo của mình làm nặng thêm); sau khi sửa ảnh nền từ 17 còn 2 lần trong 9 giây. Mô phỏng wifi 6 Mbit/s: 2,1 → 0,3 giây.
- Đọc chữ trên hình có nền video: `lib/textMask.ts`; 4 video nền Giáng sinh thật đúng 99,2–99,9% (trước có slide 9–36%, kẹt lời cũ, ra chữ rác). OBS thật: lời lên sau 0,8–1,2 giây, hết lời tắt sau 0,3 giây.
- Bỏ "Lọc chữ trắng" (lộ nền), OBS còn cảnh `_HDMI` cũ thì tự gỡ. Mục chương trình hiện dải tên mục (`slideKind.ts`).
- TV có tiếng không hình: `playRoute.ts` (WebRTC → HLS → HLS có sẵn, TV nhớ). Tái hiện đúng hiện tượng bằng Edge bỏ H264: có hình sau ~1 giây.
- Hình giật do máy chính: `obsHealth` + `obsCameras` (nút giảm camera, đã thử với camera USB thật rồi trả lại như cũ). Agent code-reviewer soát, 4 lỗi tìm được đã sửa. 580 test, tsc, lint pass.

**Trạng thái hiện tại từng phần:**
- Chưa thử TV LG thật. Chưa chứng minh được nguyên nhân giật tối 22/12 (máy dev không có log OBS của buổi đó): bản mới sẽ tự báo nguyên nhân và ghi vào `logs/server.err.log`.
- Bản FreeShow mới chưa được bấm slide thật (Daniel bấm lúc còn bản cũ).

**Bước tiếp theo:** Daniel duyệt merge `dev` → `main`, máy nhà thờ cập nhật, thử TV LG + bấm slide FreeShow trước 19 giờ 24/12.

**Quyết định quan trọng & lý do:** Daniel chốt qua hộp câu hỏi: TV tự phát hiện rồi đổi cách phát · báo giật kèm nút giảm camera · bỏ Lọc chữ trắng · hiện dải tên mục. Đêm 24 dùng 100% FreeShow qua mạng.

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
