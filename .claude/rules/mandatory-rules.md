# Luật bắt buộc (mandatory rules)

Áp dụng cho mọi task trong dự án. Vi phạm bất kỳ mục nào là chưa xong task.

## 1. Chỉ chạy trong mạng nội bộ
- **Không thêm** Supabase, Vercel, Firebase, CDN hay dịch vụ cloud nào cho lúc chạy. Web phải chạy được khi nhà thờ **mất internet**.
- Mọi tài nguyên (font, icon, thư viện JS/CSS) phải **đóng gói** vào bản build. Không dùng Google Fonts hay link CDN. Font dùng `@fontsource/be-vietnam-pro`.
- Internet chỉ dùng cho 4 việc: cài đặt/cập nhật, đẩy luồng Facebook/YouTube, link **Xem từ xa** khi người vận hành bấm Bật link (Daniel chốt 24/12; hình đi thẳng người xem ↔ máy chính, hỏi máy chủ STUN của Cloudflare để tìm đường, không gửi hình qua đó), và kiểm tra "Internet: Tốt/Chậm/Mất" (`internetService`).
  - Ngoại lệ tạm (Daniel chốt 24/12): `liveMonitor.ts` gửi nhật ký đã mã hoá qua ntfy.sh tới hết ngày 25/12/2026, sau lễ gỡ. Không gửi stream key, PIN, link camera.

## 2. Không đổi cổng
80 (web/API/WS), 8443 (https: điện thoại làm camera, Daniel duyệt 18/12), 8889/tcp + 8189/udp (WebRTC), 8888 (HLS), 8554 (RTSP nội bộ), 9997 (API MediaMTX, chỉ localhost), 4455 (OBS WebSocket). Firewall, script, tài liệu và dấu trang trên TV đều phụ thuộc vào các cổng này. Riêng cổng 80 bị chiếm thì cho đổi qua `.env` `PORT=3000`, nhưng không đổi mặc định.

## 3. Bảo mật luồng và quyền điều khiển
- MediaMTX chỉ nhận **publish** từ `127.0.0.1`/`::1` (`authInternalUsers`). Không mở publish cho IP khác. Điện thoại làm camera gửi WHIP tới server Node (https 8443), Node kiểm mã bí mật của link rồi chuyển tiếp từ `127.0.0.1`; chỉ hình/tiếng (UDP 8189) đi thẳng điện thoại ↔ MediaMTX.
- Mọi thao tác điều khiển (OBS, chữ chạy, FB/YT, trình chiếu, Cài đặt, kết nối lại TV, tắt hệ thống) phải qua `requireControl` (Bearer token của phiên điều khiển). Không viết API điều khiển nào bỏ qua. Nhiều máy điều khiển cùng lúc được (Daniel chốt 16/12), máy khác máy chính phải có PIN.
- "Cho thoát" (đẩy máy khác ra) và "Tắt hệ thống live" chỉ cho **máy chính** (`isLocalRequest`).
- **Link xem từ xa** (`liveRemote.ts`, Daniel chốt 24/12): cloudflared nối vào 1 server riêng ở 127.0.0.1 (`routes/remotePublicApp.ts`) chỉ có hình live. **Không bao giờ cho đường hầm trỏ vào cổng 80 hay gắn route điều khiển / `/ws` vào đó:** yêu cầu từ internet tới từ 127.0.0.1 nên `isLocalRequest` coi là máy chính, khỏi cần PIN. Hình nối thẳng (`mediamtx/xem-xa.yml`, Daniel duyệt khuya 24/12, biết là người xem thấy được địa chỉ internet của nhà thờ): máy chủ hình phụ chỉ nghe lời mời ở 127.0.0.1, server kiểm `canWatch` trước khi chuyển; không mở cổng tường lửa, không gửi địa chỉ mạng trong nhà.
- Công khai (không token) chỉ có: `/api/status`, đăng nhập, `/api/devices/report`, ảnh slide `/api/slide-image.jpg` (lớp trình chiếu trong OBS đọc), file màn chờ `GET /api/standby-image`, `/api/standby-logo`, `/api/standby-video` (TV đọc; Daniel yêu cầu 22/12; tải lên/bỏ vẫn cần token), file ảnh / video đã thêm `GET /api/media-file/:id?key=…` (29/12: mã bí mật đổi mỗi lần bật server, chỉ trang đã đăng nhập có), hình cho máy chiếu `/api/backdrop` và `/api/backdrop/ready`, `/broken` (chỉ máy chính + mã), ảnh slide và nền bài hát `/api/slide-photo/…?key=…`, `/api/slide-file/…?key=…` (29/12: mã bí mật, chỉ có đường cho file server vừa tự đưa ra), phông chữ `/api/freeshow-font/…`, file tải `/live-powerpoint.cmd` (tên cũ `/gui-loi-bai-hat.cmd` vẫn chạy). Riêng cổng https 8443: trang `/camera/<mã>`, `GET /api/camera/<mã>`, `POST /api/camera/<mã>/status` (điện thoại báo mức đang gửi, 24/12), `/whip/<mã>…` (mã bí mật 6 ký tự trong link, Daniel chốt 18/12; sai → 404, sai 10 lần/phút/IP → 429).

## 4. Repo GitHub CÔNG KHAI: không lộ bí mật
- **Không bao giờ commit:** `.env`, stream key FB/YT, `OBS_WS_PASSWORD`, `logs/`, `data/` (có `settings.json` chứa stream key nhập trên web), `Business/` (PowerPoint, ảnh của nhà thờ).
  - Ngoại lệ duy nhất (Daniel đồng ý 20/12): logo nhà thờ đã tách `web/public/logo-nha-tho.png` + `favicon-logo.png` (chỉ hình toà nhà, không có tên chi hội), để máy nhà thờ tự có khi cập nhật. Thêm `scripts/live-nha-tho.ico` (Daniel đồng ý 21/12: biểu tượng Desktop dùng logo).
- Tài liệu (`README.md`, `docs/`) **không ghi PIN**, chỉ ghi "hỏi anh Daniel".
- PIN mặc định **chỉ** nằm dạng hash SHA-256 trong `server/src/config.ts` (`DEFAULT_PIN_SHA256`). Đây là quyết định của Daniel ngày 15/12/2026, ngoại lệ có chủ đích với rule global "không hardcode secret". `.env` `CONTROL_PIN` ghi đè được.
- **Không viết PIN thật dạng chữ** ở bất kỳ file nào trong repo: code, test, mock, tài liệu, nhật ký, commit message.
  - Test truyền một PIN giả (vd `5678`) cùng hash của nó vào hàm.
  - Mock UI chấp nhận PIN 4–8 số bất kỳ (xem `mock-strategy.md`).
- **Trước mỗi lần push**, chạy và đọc kết quả:
  ```bash
  git status --short                     # .env, logs/, data/ không được xuất hiện
  git grep -nE "live2/[A-Za-z0-9-]{8,}|rtmp/[A-Za-z0-9_-]{8,}|OBS_WS_PASSWORD=[^ #]+|CONTROL_PIN=[0-9]" -- . ':!*.md'
  ```
  Có kết quả thì **dừng, không push**, báo Daniel.

## 5. Git
- Làm và commit trên **`dev`**. **`main`** = bản ổn định cho máy nhà thờ. Chỉ merge `dev` → `main` khi Daniel duyệt.
- Không `--force`, không `--no-verify`, không `--amend` commit đã push.
- Commit message tiếng Việt, kết thúc bằng dòng attribution theo system-reminder.

## 6. Không tự ý xoá/đổi
- Không xoá file khi chưa hỏi Daniel. Không refactor code ngoài phạm vi task.
- Muốn sửa logic đang chạy thì nói rõ sửa gì và vì sao.
- Báo trước nếu thay đổi có thể làm hỏng tính năng đang có.

## 7. Kích thước file
Mỗi file ≤ 200 dòng. Dài hơn thì tách component/hàm. Ngoại lệ: file do shadcn CLI sinh ra trong `web/src/components/ui/`, và `docs/KE-HOACH-TRIEN-KHAI.md`.

## 8. UI cho người không biết code
- Chữ đời thường: "Đang phát sóng", "Chưa có thiết bị nào đang xem", "Internet: Mất". Không viết "WebRTC", "bitrate", "HLS", "WHEP", "OBS WebSocket" ngoài mục **"Chi tiết kỹ thuật"**.
- Chữ người dùng nhìn thấy (giao diện, cửa sổ chờ, câu báo lỗi, hướng dẫn) **không dùng "web", "trang web", "trang điều khiển", "tải lại trang"** (Daniel chốt 24/12): gọi là **"màn hình điều khiển"** hoặc "phần mềm"; cần tải lại thì ghi "Bấm F5", không ghi "mở lại cửa sổ" (đang phát mà đóng cửa sổ là dừng phát). Cũng không dùng chữ nghe như phần mềm đang lục máy cá nhân ("dọn", "quét máy", "phần mềm cũ", "không thấy … đang chạy"; Daniel 24/12): ghi "Chuẩn bị khởi động". Trong code, comment, CLAUDE.md vẫn gọi "trang điều khiển" như cũ.
- Thông báo lỗi nói **phải làm gì**, không chỉ nói lỗi gì. Ví dụ: "OBS chưa mở. Bấm [Mở OBS]".
- Thao tác nguy hiểm (Dừng phát, Dừng FB/YT, Tắt hệ thống, Kết nối lại các thiết bị) phải có hộp xác nhận.

## 9. Định nghĩa "xong task"
1. `npm run build` và `npm test` pass. Giai đoạn T11 phải thử trên TV/laptop thật.
2. **Tự đo giật hình** (Daniel chốt 31/12, vì sửa chỗ này hay hỏng chỗ kia): sửa gì có thể đụng tới hình (slide, lời, OBS, máy chiếu, lớp vẽ, các script `lib/` của máy chiếu) thì chạy `scripts/do-giat.mjs`, báo số lần giật / số lần đổi. Đủ 3 tình huống: **chưa mở OBS**, OBS mở chưa phát, **đang phát** (thêm lượt bật cửa sổ nhỏ của camera); mỗi tình huống đo `powerpoint` và `tron` (PowerPoint ↔ FreeShow). Đụng tới FreeShow thì đo cả lúc FreeShow đang mở. Máy không phát sóng thì được tự bật lại hệ thống, phát thử trong mạng nội bộ, đóng / mở OBS; đang phát thật thì không đụng, hỏi Daniel. Không bao giờ lên Facebook / YouTube. Xong trả lại đúng cài đặt cũ.
3. Ghi `.claude/progress-log.md` và tick checklist trong `docs/KE-HOACH-TRIEN-KHAI.md`.
4. Commit + push `dev` (đã kiểm bí mật ở mục 4).
5. Gọi `PushNotification` báo Daniel.

## 10. Thông báo cho Daniel
Gọi `PushNotification` khi **xong một task** hoặc **cần Daniel xác nhận/trả lời**. Viết 1 dòng < 200 ký tự, việc cần làm đặt lên đầu. Không gửi cho tiến độ lặt vặt.

## 11. Cập nhật phần mềm trên máy nhà thờ
- Không bao giờ tự cập nhật. Chỉ cập nhật khi người dùng bấm đúp `scripts\Cap-nhat.cmd` (dự phòng, không còn biểu tượng Desktop từ 19/12) hoặc nút **CẬP NHẬT HỆ THỐNG LIVE** trong Cài đặt (chỉ máy chính, Daniel duyệt 19/12).
- Script đó phải **từ chối khi đang phát sóng**, chỉ `git pull --ff-only origin main`, không tự `reset`.

## 12. Chưa làm cho tới khi Daniel yêu cầu
Đổi PIN trên web. (Lời bài hát/trình chiếu PowerPoint đã làm 16/12, mã QR link xem live đã làm 19/12, xem trước OBS khi chưa phát + ảnh nền màn chờ + bản nhẹ 480p đã làm 22/12, đều theo yêu cầu.) Xem mục "Để sau" trong `docs/KE-HOACH-TRIEN-KHAI.md`.
