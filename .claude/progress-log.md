# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-23 (khuya) — T28: cửa sổ chờ thay cmd, hướng dẫn người mới, xem trước mượt, camera điện thoại 4K + zoom, toast mới

**Đã hoàn thành:**
- "Xem live giật mà OBS không sao" trên máy dev: do **chưa phát**, khung xem trước chỉ chụp 1 hình/giây. Lúc phát đo được 30 hình/giây, không rớt (450/450 khung trong 15 giây). Sửa: máy chính ~8 hình/giây (đo thật 7,8), dòng chữ dưới "Xem live" nói rõ TV đang ở màn chờ.
- Cửa sổ chờ WPF (`scripts/man-hinh-cho*.ps1`, `lib/giao-dien.ps1`, `lib/phan-mem.ps1`): script cũ chạy ẩn, báo từng bước; hỏng thì về cửa sổ đen.
- Hướng dẫn 7 bước (`components/control/guide/`), điện thoại làm camera (độ nét theo máy tới 4K, zoom, ống kính, hiện cỡ đang gửi thật).
- Toast: chữ dính viền là lỗi chỉ có ở bản dựng (gỡ `@layer` làm `padding:0` thắng CSS sonner tự chèn), vẽ lại bằng lớp Tailwind.
- OBS bị tắt ngang thì lần sau đứng chờ hộp Safe Mode (OBS 33 bỏ `--disable-shutdown-check`; tối nay chờ hơn 5 phút): xoá dấu `.sentinel\run_*` trước khi mở OBS; bấm Mở lại lúc đang phát thì dừng phát trước (24 → 10 giây, OBS đóng êm).
- Thử thật ở `C:\LiveStream`: cài lần đầu 76 giây; mở 15 giây; cập nhật từ bản 43c43c2 (cách cũ) và từ bản mới ~80 giây; bấm mở / cập nhật lúc đang phát không mất sóng.

**Trạng thái hiện tại từng phần:**
- Chưa thử: điện thoại thật (zoom, 4K, iPhone), nút CÀI TỰ ĐỘNG trên máy thiếu phần mềm thật, máy nhà thờ.
- Chưa kết luận được vụ giật ở nhà thờ 22/12.

**Bước tiếp theo:** đã lên `main` (Daniel duyệt). Cập nhật máy nhà thờ, mở / tắt thử vài lần trước giờ lễ 24/12.

**Quyết định quan trọng & lý do:** Daniel chốt: cửa sổ có từng bước cho cả mở, cập nhật, cài · chỉ báo phần mềm khi thiếu · hướng dẫn chỉ thẳng vào nút, chữ đơn giản · lên máy nhà thờ trước đêm 24. Chỉ thiếu OBS thì cho Bỏ qua, để trang điều khiển và TV vẫn mở được như trước.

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
