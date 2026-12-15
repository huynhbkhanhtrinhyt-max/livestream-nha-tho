# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-16 (sau nửa đêm) — Đổi tên chung cho mọi chương trình + trang trí theo mùa; lịch thử OBS cùng Daniel; đẩy lên main + dev

**Đã hoàn thành:**
- Daniel chọn qua hộp câu hỏi (cả 4 phương án khuyến nghị): tên phần mềm **Live Nhà Thờ**; biểu tượng Desktop **BẬT HỆ THỐNG LIVE**; màn chờ **"Chào mừng quý ông bà anh chị em"**; trang trí **tự đổi theo mùa** (1/12 → 6/1: tuyết + ngôi sao + nền đỏ/xanh; ngày khác: nền trơn + hình nhà thờ).
- Tên gom vào `web/src/config.ts` (`APP_NAME`, `LAUNCHER_NAME`, `STANDBY_TITLE`, `CHRISTMAS_DECOR`). Thêm `lib/season.ts` (+ test), `components/BrandIcon.tsx`, `public/favicon-church.svg`; xem trước bằng `?season=christmas|normal`.
- Màn chờ thu nhỏ chữ khi màn hình thấp ≤ 480px (điện thoại xoay ngang trước đây bị tràn).
- Câu mẫu có chữ Giáng sinh đổi sang câu chung: chữ chạy mẫu "Cảm ơn quý vị đã đến dự chương trình…", `STANDBY_TEXT` trong `.env.example`.
- Tài liệu: README, HUONG-DAN-CAI-DAT, HUONG-DAN-SU-DUNG, KE-HOACH (mục thay đổi 16/12), CLAUDE.md, rules.
- Máy dev của Daniel có OBS 33.0.3 + "USB Camera" (dùng cho mốc thử OBS + web).
- Daniel hỏi khi nào cần anh thử OBS cùng web: đã lập 4 mốc (mục Bước tiếp theo). Quy tắc báo cáo mới: mục "Anh cần làm gì để test" tách **Trên OBS** / **Trên phần mềm live** (chi tiết ở `CLAUDE.md`, mục Thông báo cho Daniel).
- `npm run build`, `npm run lint`, `npm test` (64 test) pass; Playwright 8 cỡ màn hình × 2 kiểu trang trí, không lỗi console. Commit `100279f` lên cả `main` + `dev`.

**Trạng thái hiện tại từng phần:** như entry dưới (T4 chưa làm). Đang chờ Daniel trả lời có bắt đầu T4 ngay không.

**Bước tiếp theo (session sau nên làm gì):**
- T4 player thật, rồi T7 + T5, T8. Các mốc cần Daniel thử (báo bằng `PushNotification`, báo cáo ghi từng bước):
  1. Xong T4: OBS trên máy Daniel phát hình USB Camera → trang xem trên laptop + điện thoại có hình, có tiếng, trễ < 1 giây (~15 phút).
  2. Xong T7 + T5: trang điều khiển mở OBS, bắt đầu/dừng phát, đổi cảnh; điện thoại nhập PIN, máy thứ 2 bị chặn (~30 phút).
  3. Xong T8: phát lên YouTube/Facebook, YouTube Studio có hình. Đã nhắc Daniel bật phát trực tiếp trên kênh YouTube sớm (lần đầu YouTube có thể bắt chờ 24 giờ).
  4. 19–23/12 ở nhà thờ: máy chính + camera, mixer, TV các tầng; chạy thử 20/12, tổng duyệt 23/12.
- Trước mỗi mốc tự thử phần làm được: ffmpeg phát hình mẫu, OBS bản chạy riêng (portable, thư mục tạm) để không đụng cảnh/cài đặt OBS Daniel đang dùng.

**Quyết định quan trọng & lý do:**
- Hệ thống dùng cho nhiều chương trình nên bỏ chữ Giáng sinh khỏi tên. Trang trí Giáng sinh tự bật theo ngày để đêm 24/12 vẫn có không khí mà không ai phải chỉnh.
- Daniel đổi tên repo GitHub thành `livestream-nha-tho` (16/12). Đã đổi remote `origin`, link tải code trong README, tên gói trong `package.json` và kế hoạch. Link cũ vẫn tự chuyển sang link mới.
- Quy tắc báo cáo khi thử OBS ghi vào `CLAUDE.md` (không chỉ bộ nhớ máy dev) để phiên sau, kể cả trên máy khác, đều theo.

### 2026-12-16 (rạng sáng) — UI điện thoại + trạng thái OBS, xong T3, phần code T2; đẩy lên main + dev

**Đã hoàn thành:**
- Đổi chữ "Live Giáng sinh" → "Live Trực Tuyến"; xoá `FloorPicker.tsx` + `TV_LIST`; repo chỉ còn nhánh `main` + `dev`.
- Daniel chọn qua hộp câu hỏi: người vận hành trên điện thoại = **4 tab dưới cùng**; xem live trên điện thoại = **dọc + Kiểm tra nhanh** (hình, vạch tiếng, mạng); trang điều khiển máy chính = **cửa sổ riêng** (Edge `--app`, làm ở T10).
- Trạng thái kết nối OBS trên UI: chưa mở / đang mở / lỗi + lý do / sẵn sàng / OBS phát mà máy chủ chưa có hình (12 giây) / MediaMTX tắt. Hàm thuần `describeBroadcast` có test. Giả lập: `?obs=starting|error|nosignal|noscene`, `?mediamtx=down`. Giao thức: `ObsState.status` + `problem` (thay `connected`), `StreamStats.mediamtxUp`.
- T2 (code): MediaMTX **v1.22.1** + `mediamtx.yml` (`runOnAvailable`, RTSP chỉ 127.0.0.1 + TCP, tắt MoQ); script `tai-mediamtx`, `start-all`, `stop-all`, `open-firewall`, `test-stream` + `lib/common.ps1`. Chạy thử trên máy dev: có hình sau ~1,7 s, mất hình < 2 s, player :8889/live có hình + tiếng.
- T3: server Express + WebSocket hub + presence theo từng kết nối + `mediamtxService` + dashboard + `GET /api/status`; web `wsClient` + `realViewerService`. Bản build thật + server thật: điện thoại mở trang xem thấy "Chưa phát sóng", server ghi thiết bị vào/rời.
- Tài liệu: cấu hình tối thiểu (máy chính / điện thoại / máy xem) trong `HUONG-DAN-SU-DUNG.md`; README có cài đặt (1 chạm + cài tay) và cách dùng cụ thể; `HUONG-DAN-CAI-DAT.md` mục 6 (thử hạ tầng).
- `npm run build`, `npm run lint`, `npm test` (61 test) pass. Playwright: điện thoại 390×700 thấy nút DỪNG PHÁT không cần cuộn; laptop giữ bố cục cũ; xoay máy giữ nguyên thẻ video; không lỗi console.

**Trạng thái hiện tại từng phần:**
- Web: giao diện máy tính + điện thoại xong (dữ liệu giả). Bản thật: trang xem đã nối WebSocket thật nhưng player còn tạm (T4); trang điều khiển chưa nối (chờ T7 + T5).
- Server: `verifyControlToken` luôn false tới T7; `obs` giữ chỗ `status: off` tới T5; `internet` = unknown, `restream` stopped tới T8; `ticker` null tới T6.
- T2: phần ở nhà thờ chưa làm (mạng, OBS, thử từ tầng khác).

**Bước tiếp theo (session sau nên làm gì):**
- T4 player thật (WHEP/HLS) + đo `getStats()` cho Kiểm tra nhanh (`onStats` đã có chỗ cắm). Sau đó T7 (đăng nhập/khoá) để nối trang điều khiển, rồi T5 (OBS).
- Daniel làm phần T2 ở nhà thờ theo `docs/HUONG-DAN-CAI-DAT.md` mục 6.

**Quyết định quan trọng & lý do:**
- Ghim MediaMTX v1.22.1 vì tên khoá yml đổi giữa các bản; API đọc trường mới (`online`, `inboundBytes`, `readerCount`), thiếu thì dùng trường cũ.
- Điện thoại dọc mặc định tắt tiếng (đi kiểm tra giữa lễ), TV luôn có tiếng. Chỉ 1 thẻ `<video>` cho cả 2 bố cục nên xoay máy không mất kết nối.
- Tab điện thoại luôn giữ (chỉ ẩn) để chữ đang gõ không mất; video xem trước chỉ chạy ở tab Phát sóng; chữ chạy hiện lại từ đầu khi quay về tab.
- Daniel cho đẩy cả `main` lẫn `dev` (16/12).

### 2026-12-15 (khuya) — Daniel duyệt lại UI: bố cục mới trang người vận hành, máy xem không cài gì

**Đã hoàn thành:**
- Push GitHub lần đầu: `main` (T0) + `dev` (T1) lên https://github.com/huynhbkhanhtrinhyt-max/livestream-nha-tho (quét bí mật sạch).
- Daniel chọn qua hộp câu hỏi (mockup ASCII): bố cục mới cho `/dieu-khien` = Trạng thái → [Xem live + nút đổi cảnh ngay dưới hình | Link chung + Thiết bị xem live] → [Chữ chạy | FB/YT] → Chi tiết kỹ thuật. Đo bằng Playwright 1366×650 (laptop 1366×768 trừ thanh trình duyệt): thấy đủ trạng thái, nút đổi cảnh, link, 4 thiết bị, không cần cuộn.
- Màn hình xem `/`: bỏ bước chọn tầng (`FloorPicker`) và `?tv=`/`?auto=1`. Giờ là 1 màn: ô "Tên thiết bị này" + nút XEM LIVE (`StartOverlay`). Tên lưu localStorage; lần sau điền sẵn và focus vào nút (TV chỉ cần bấm OK).
- Tài liệu + kế hoạch: bỏ `Cai-dat-may-xem.cmd`, `xem-live.ps1`, Edge kiosk; thêm mục "Thay đổi so với plan ban đầu" trong `docs/KE-HOACH-TRIEN-KHAI.md`.
- Mẫu báo cáo 4 mục (Đã làm được gì / Anh cần làm gì để test / Chưa làm được gì / Lưu ở đâu) ghi vào `~/.claude/CLAUDE.md`, áp dụng mọi dự án.
- `npm run build`, `npm run lint`, `npm test` (15 test) pass; Playwright không lỗi console.

**Trạng thái hiện tại từng phần:**
- `web/src/components/viewer/FloorPicker.tsx` không còn dùng, chờ Daniel cho phép xoá. Xoá xong thì `TV_LIST` trong `shared/tvList.ts` chỉ còn test dùng (dọn cùng lúc).
- Lớp mock/real giữ nguyên; `realServices.ts` vẫn là stub.

**Bước tiếp theo (session sau nên làm gì):**
- Daniel xem bản thật (`npm run dev:web` → `/dieu-khien`, `/`), góp ý nếu cần; duyệt xong mới merge `dev` → `main`.
- T3 server khung + T4 player thật (máy dev chưa có ffmpeg/OBS).

**Quyết định quan trọng & lý do:**
- Máy xem không cài gì (Daniel muốn chỉ cần link). Hệ quả: mỗi lần mở trang phải bấm XEM LIVE (trình duyệt chặn tự phát có tiếng); máy chính phải bật hệ thống trước, TV mở trước thì F5.
- Chỉ 1 link chung, không link riêng từng tầng (Daniel chọn): máy xem tự nhập tên.
- T3: presence phải theo từng kết nối WS, không theo `tvId` (2 máy có thể trùng tên).
