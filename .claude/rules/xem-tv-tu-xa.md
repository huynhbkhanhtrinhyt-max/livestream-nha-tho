---
paths:
  - "web/vite.config.ts"
  - "package.json"
  - "web/src/index.css"
  - "web/src/components/{viewer,remote,devicecheck}/**"
  - "web/src/components/control/{standby,remote}/**"
  - "web/src/pages/{ViewerPage,RemoteViewPage,DeviceCheckPage}.tsx"
  - "web/src/lib/player/**"
  - "web/src/lib/detectDevice*.ts"
  - "web/src/hooks/{usePlayer,useRemote*,useViewerConnection}.ts"
  - "server/src/liveRemote.ts"
  - "server/src/routes/remote*.ts"
  - "server/src/services/remote/**"
  - "server/src/services/standby*.ts"
  - "server/src/controllers/standbyController.ts"
  - "server/src/lib/standbyVideoArgs.ts"
  - "shared/{remoteView,standby,viewer}*.ts"
  - "mediamtx/**"
---
# Trang xem: TV, điện thoại, màn chờ, link xem từ xa

Tách từ `CLAUDE.md` 26/12/2026. Đổi hành vi thì sửa luôn ở đây.

- **Màn chờ TV** (22/12): `services/standbyService.ts` ghép kiểu chữ (`settings.standby`, sửa bằng `PUT /api/settings {standby}`) + ảnh nền + logo (`standbyImageService`, 2 loại) + video (`standbyVideoService`), file ở `data/standby/`. Video tải lên được ffmpeg chuyển sang H264 1080p ≤ 4 Mbps chạy ngầm, ưu tiên thấp (`lib/standbyVideoArgs.ts`), xong thì chụp 1 ảnh làm ảnh nền (điện thoại chỉ hiện ảnh đó); đang phát sóng thì từ chối. Đổi là `liveHubEvents.ts` gửi lại `state`; tiến độ chuyển chỉ vào dashboard. GET công khai (TV không có token).
- **Bản nhẹ 480p** (22/12): path `live-low` (`runOnDemand`, chỉ chạy khi có máy xem). Chọn bản ở web `lib/player/qualityPolicy.ts` (điện thoại bản nhẹ, máy yếu mạng tự chuyển, `?quality=low|high`); máy xem báo `variant` trong `viewer:status`. TV có tiếng mà không có hình thì tự đổi cách phát và nhớ lại (`lib/player/playRoute.ts`, 23/12). **Hình đứng mà tiếng vẫn chạy** (TV TCL đêm lễ, 24/12): `currentTime` vẫn chạy theo tiếng nên phải đếm khung hình (`watchPlayback` → `frozen`): nối lại, đứng lần 2 hoặc bản nhẹ vẫn yếu 20 giây thì sang HLS. TV giả làm điện thoại (BrowseHere) nhận ra nhờ không có cảm ứng (`detectKind(ua, maxTouchPoints)`): trong trang luôn dùng `currentKind()`. Chi tiết: streaming-pipeline.md.
- **Link xem từ xa** (Daniel chốt 24/12): `liveRemote.ts` mở server riêng ở cổng ngẫu nhiên của 127.0.0.1 (`routes/remotePublicApp.ts`, chỉ có hình) rồi chạy cloudflared (`services/remote/tunnel.ts`, tự tải bản ghim + kiểm SHA-256 vào `cloudflared/`, gitignore). Tối đa 50 người, mặc định 1080p, **có link là vào xem ngay** (Daniel chốt tối 24/12; `remoteViewers.ts`); bật "Duyệt người xem" thì phải được [Cho vào] hoặc nhập mật khẩu = PIN điều khiển (sai 5 lần/10 phút thì chặn). **Hình nối thẳng người xem ↔ máy chính** bằng WebRTC (Daniel chốt khuya 24/12, sau khi HLS qua Hồng Kông bị giật): `services/remote/directServer.ts` chạy riêng 1 MediaMTX với `mediamtx/xem-xa.yml` (hỏi STUN Cloudflare để biết đường vào; **đừng gắn STUN vào mediamtx.yml**: mất internet là TV trong nhà phải chờ), `directSessions.ts` chuyển lời mời WHEP và cắt phiên khi bị cho thoát / đổi link (hình không qua Node nên phải tự cắt). Không nối thẳng được sau 9 giây, rớt 3 lần, hoặc giật quá nửa thời gian trong 20 giây (`web/src/lib/player/remoteRoute.ts`) thì tự sang HLS qua đường hầm, đứng sau 5 giây cho mượt. Đừng hạ HLS xuống 3 giây hay cho phát nhanh để bắt kịp: đã thử, giật. 50 người ở 1080p cần ~185 Mbps tải lên; link cloudflared miễn phí chỉ dành cho thử nghiệm và tối đa 200 lượt tải cùng lúc. Mỗi lần bật là 1 địa chỉ mới, phải chờ tên miền có trên internet (~30 giây) mới hiện link: đưa sớm thì máy người xem nhớ nhầm "không có".
- **TV đời cũ** (TV LG 65UP7550PTC webOS 6 ≈ Chrome 79 mở link chỉ thấy màn hình trắng, 21/12): `web/vite.config.ts` dựng cho Chrome 64+ (`build.target`, `@vitejs/plugin-legacy` thêm polyfill, plugin `flattenCssLayers` gỡ `@layer` của Tailwind v4 bằng `@csstools/postcss-cascade-layers`). Plugin đó còn chạy `oldTvFallbacks` (24/12): thêm `vh` dự phòng cho mọi `svh`, đổi `padding-inline`… sang kiểu cũ. `h-svh` ở khung xem live từng làm mọi TV Chrome < 108 **đen thui mà có tiếng** (khung cao 0): khung TV bám `fixed inset-0`, đừng đặt chiều cao bằng `svh`/`dvh`. Chrome mới không thấy lỗi kiểu này, phải thử bằng Chromium đời cũ (`https://storage.googleapis.com/chromium-browser-snapshots/Win_x64/706915/chrome-win.zip` = Chrome 79, chạy `--headless --remote-debugging-port`). Đừng bỏ các phần này. **Hệ quả:** thư viện tự chèn CSS lúc chạy (sonner) thua lệnh `padding:0` của Tailwind ở bản dựng, `dev:web` không thấy (toast dính chữ, 23/12): thư viện kiểu đó phải vẽ bằng lớp Tailwind và kiểm trên bản dựng (`VITE_USE_MOCK=true npx vite build … --outDir <thư mục tạm>`). Sau khi đổi thư viện/cú pháp, kiểm bản dựng không còn `?.` `??` `||=` `??=` `&&=` `static {}` (đọc cây cú pháp bằng `acorn`, có sẵn qua eslint/terser, repo chưa có script; không tìm chữ: `?.5` trong số thập phân không phải lỗi).
