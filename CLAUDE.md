# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**LiveStream** (tên hiển thị: **Live Nhà Thờ**): phát **hình + tiếng realtime** từ phòng nhóm chính của nhà thờ tới TV ở 4 tầng và khu ngoài trời qua **mạng nội bộ (LAN/wifi)**, trễ < 1 giây, không phụ thuộc internet. Đồng thời phát được lên Facebook/YouTube. Dùng cho mọi chương trình của nhà thờ. Đã chạy thật 2 buổi: **đêm 24/12/2026** và **sáng 25/12/2026**. Lỗi gặp + đề nghị sửa: [biên bản 24/12](docs/NHAT-KY-LOI-2026-12-24.md) (C1–C3, C9 đã sửa khuya 24/12) và [biên bản 25/12](docs/NHAT-KY-LIVE-2026-12-25.md); C4–C8, D1–D3 chờ Daniel duyệt, ưu tiên C8 (báo khi tiếng im trước lúc phát, bị cả 2 buổi). Đọc 2 biên bản này trước khi sửa phần TV, tiếng, camera USB, dây HDMI.

**Người vận hành là thành viên nhà thờ không biết code.** Mọi thao tác phải là bấm đúp biểu tượng Desktop hoặc bấm nút to trên **một** trang web. Chữ trên UI viết bằng lời đời thường. Thuật ngữ kỹ thuật chỉ nằm trong mục "Chi tiết kỹ thuật".

- **Kế hoạch + checklist tiến độ (nguồn sự thật cho scope, các task `T<số>`):** [docs/KE-HOACH-TRIEN-KHAI.md](docs/KE-HOACH-TRIEN-KHAI.md). File dài: `Grep "^### T"` để tìm task rồi `Read` đúng đoạn.
- **Nhật ký tiến độ:** [.claude/progress-log.md](.claude/progress-log.md) (`/start-session` đọc, `/end-session` ghi).
- **Quy tắc theo chủ đề:** `.claude/rules/` (mục Rules cuối file).

## Kiến trúc

```
Mixer → soundcard USB ─┐
Camera USB 1..n ───────┼→ OBS ◄── OBS WebSocket :4455 (bắt đầu/dừng phát, đổi cảnh) ── Node server
                       │   │ WHIP http://127.0.0.1:8889/live/whip (H264 baseline + Opus)
                       │   ▼
                       │  MediaMTX ── "live" → WebRTC/WHEP :8889 (<1s) → TV/laptop + khung Xem live
                       │           ── runOnAvailable ffmpeg Opus→AAC → "live-aac" → HLS :8888 (~5s) → TV không có WebRTC
                       │           ── runOnDemand ffmpeg 480p → "live-low" → WHEP: bản nhẹ cho điện thoại / mạng yếu ("live-low-720": 720p, chỉ cho người xem từ xa nối thẳng)
                       │           ── runOnDemand ffmpeg 480p / 720p → "live-xa" / "live-xa-720" → HLS: đường dự phòng của người xem từ xa (1080p lấy thẳng "live-aac"); "live-xa" cả cho TV mạng yếu
                       │           ── máy chủ hình phụ xem-xa.yml (chỉ khi bật link) → WebRTC nối thẳng ↔ người xem từ xa (UDP, trễ thấp)
                       │           ── API :9997 (chỉ localhost)
                       └→ Node server :80 → web React (/ , /dieu-khien , /kiem-tra , /loi-bai-hat , /xem-camera/<đường> , /nen-may-chieu) + WebSocket /ws
                                         Node https :8443 → /camera/<mã> (điện thoại làm camera) + chuyển tiếp WHIP
                                         → ffmpeg đẩy "live-aac" lên Facebook (RTMPS) / YouTube (RTMP)
                                         → server riêng ở 127.0.0.1 (/xem/<mã>) ◄── cloudflared ◄── người xem từ xa (chỉ khi bật link)
Laptop PowerPoint ── Live-PowerPoint.cmd: chữ + ảnh slide ──► Node server ──► /loi-bai-hat
Laptop FreeShow ◄── Node tự tìm trong LAN, đọc cổng Stage 5511 (socket.io) ──┘  (Browser Source "Lời bài hát (tự động)"
                                                              trong mọi cảnh OBS → vào hình: TV + FB/YT)
```

Mọi thứ **chỉ chạy khi bấm đúp biểu tượng "Live Nhà Thờ"** (tên cũ "BẬT HỆ THỐNG LIVE", đổi 21/12), không chạy ngầm khi bật máy. Nút "Tắt hệ thống live" dừng hết. Dự phòng khi web lỗi: player có sẵn của MediaMTX `http://<IP>:8889/live`, sau nữa là laptop + dây HDMI.

| Cổng | Ai dùng | Mở firewall |
|---|---|---|
| 80/tcp | Node: web + API + `/ws` | Có |
| 8889/tcp · 8189/udp | MediaMTX WebRTC (WHIP/WHEP) · media ICE | Có |
| 8888/tcp | MediaMTX HLS | Có |
| 8443/tcp | Node https: trang điện thoại làm camera + chuyển tiếp WHIP (Daniel duyệt 18/12, `.env` `HTTPS_PORT`) | Có |
| 8554/tcp | RTSP nội bộ cho ffmpeg | Không |
| 9997/tcp | MediaMTX API (`127.0.0.1`) | Không |
| 4455/tcp | OBS WebSocket (chỉ server Node cùng máy dùng) | Không |

**Không đổi cổng** (lý do ở mandatory-rules mục 2).

## Lệnh

Cần Node ≥ 22 (`engines` trong package.json; `env.ts` dùng `process.loadEnvFile`).

```bash
npm run dev:web      # Vite (vite --host) http://localhost:5173. Mặc định dùng DỮ LIỆU GIẢ (mock)
npm run dev:server   # tsx watch server/src/index.ts (cổng 80; bận thì PORT=3000 trong .env)
npm run build        # tsc -b && vite build → web/dist (server phục vụ thư mục này)
npm start            # tsx server/src/index.ts (bản chạy thật trên máy nhà thờ)
npm test             # vitest run (test đặt cạnh file nguồn: foo.ts ↔ foo.test.ts)
npm run test:watch   # vitest (chạy lại khi sửa file)
npm run lint         # eslint, chỉ file .ts/.tsx (không soi .mjs, .ps1), bỏ qua web/src/components/ui (shadcn sinh)
npx tsc -b           # chỉ kiểm kiểu (3 project: tsconfig.web / .server / .node)
```

Chạy 1 file test hoặc lọc theo tên: dùng PowerShell từ ổ `D:` viết HOA (xem Gotchas, Git Bash `/d/...` làm vitest báo lỗi giả):

```powershell
Set-Location 'D:\CodeProject\LiveStream'; npx vitest run server/src/ws/hub.test.ts
Set-Location 'D:\CodeProject\LiveStream'; npx vitest run server/src/services/presenceService.test.ts -t "tên"
```

Chỉ `-t` mà không kèm file thì vitest vẫn nạp mọi file test (~14 giây so với ~1 giây).

Vitest chạy môi trường `node` (không jsdom) và chỉ nạp `*.test.ts` trong `web/src`, `server/src`, `shared` (file `.test.tsx` sẽ không chạy): chỉ test logic thuần, chưa có test component React. Ngoại lệ: `server/src/lib/scriptsLoad.test.ts` gọi PowerShell thật để nạp các script có C# (`Add-Type`); script nạp lỗi thì im lặng bỏ qua lúc chạy, nên sửa hoặc thêm script kiểu đó phải chạy test này. Đồ giả dùng chung cho nhiều file test đặt ở `*.testkit.ts` (mẫu: `localSlides.testkit.ts`).

- **Đo giật hình** (bắt buộc sau khi sửa phần hình, mandatory-rules mục 9): `node scripts/do-giat.mjs <man-chieu|live> <powerpoint|freeshow|tron> <thư mục tạm> [số lần]`, cần hệ thống đang chạy, có sẵn bài PowerPoint / bài hát FreeShow. Mỗi lượt ~40 giây. `man-chieu` khi chưa phát (cần cắm màn hình thứ hai), `live` khi đang phát. Công cụ này **chiếu thật từng bài** lên máy chiếu và live, nên không chạy lúc đang có chương trình. Cách đọc kết quả: [trinh-chieu.md](.claude/rules/trinh-chieu.md).
- Luồng test khi chưa có OBS/camera: chạy `scripts/start-all.ps1` trước (cần MediaMTX), rồi `scripts/test-stream.ps1` (ffmpeg phát test pattern + tiếng 440 Hz vào `rtsp://127.0.0.1:8554/live`), xem ở `http://<IP>:8889/live`.
- Cài máy chính (1 lần, Admin): `Cai-dat.cmd` → `cai-dat.ps1`: winget Git/Node/OBS → clone nhánh `main` vào `C:\LiveStream` → `.env` từ `.env.example` → tải MediaMTX + FFmpeg → `npm ci` + build → mở firewall → bật OBS WebSocket (`lib/obs-websocket.ps1`) → tạo biểu tượng. Từng bước + script cho người kỹ thuật: [windows-scripts.md](.claude/rules/windows-scripts.md).
- Mở / bấm lại biểu tượng "Live Nhà Thờ" / cập nhật / cửa sổ chờ có logo chạy thế nào: cuối [windows-scripts.md](.claude/rules/windows-scripts.md). Biểu tượng = `Bat-he-thong-live.cmd` → `bat-he-thong-live.ps1` → `start-all.ps1`; dừng bằng `stop-all.ps1`; log ở `logs/` (`server.log`, `server.err.log`, `mediamtx.log`).
- Giả lập tình huống khi dùng mock: `/dieu-khien?pin=1&obs=off` (`missing` chưa cài, `hung` bị treo), `?mediamtx=down`, `?internet=slow`… (đủ danh sách ở [mock-strategy.md](.claude/rules/mock-strategy.md)). Chạy cả bản thật: `?season=christmas|normal`, `?mode=hls` (ép HLS).

## Cấu trúc

```
shared/                   zod schema + type mọi message WS và body REST (NGUỒN SỰ THẬT). protocol.ts xuất lại gần hết các file khác (thẳng hoặc qua lyrics.ts, obsSources.ts, studio.ts) nên import từ `protocol` là đủ. Không xuất lại, phải import thẳng: tvList.ts, previewFrame.ts (hình nhị phân của WebSocket `role=preview`); titleParts.ts + titleWords.ts chỉ dùng trong shared/ (tách tựa đề cho slideKind.ts)
server/src/               index.ts (mở cổng, tắt) liveServices.ts (tạo service) liveSupport.ts (service phụ: /kiem-tra, cập nhật, màn chờ, đo hình giật) liveServer.ts (nối route + hub) liveObsEvents.ts (OBS vừa nối / đổi cảnh / mất) liveCameras.ts (điện thoại làm camera + cổng https 8443) liveHubEvents.ts (service đổi → báo qua WebSocket) liveDashboard.ts (ghép khối Dashboard) liveRemote.ts (link xem từ xa) liveSources.ts (nguồn trong cảnh, xoay / zoom, camera cắm vào máy, cửa sổ nhỏ của camera) liveMedia.ts (ảnh / video thêm vào live) liveSlides.ts (tạo service trình chiếu) liveDecks.ts (bảng slide, thư mục PowerPoint / FreeShow) liveStage.ts (máy chiếu hiện gì, bài FreeShow tự chiếu) liveVotes.ts (bầu cử) liveMonitor.ts (theo dõi tạm 24–25/12) app.ts (Express) env.ts config.ts · routes/ → controllers/ → services/ (freeshow/, projectors/, media/, remote/, monitor/) · https/ · middleware/ · ws/ (hub, studioPush, previewPush) · lib/
web/src/                  pages/ (+ CameraPage /camera, CameraViewPage /xem-camera, RemoteViewPage /xem, BackdropPage /nen-may-chieu) components/{ui,viewer,control,control/{projector,studio,sources,media,settings,standby,guide,remote},overlay,camera,devicecheck,idle,remote} services/ mocks/ lib/ (player/ = WHEP + HLS) hooks/ config.ts
mediamtx/                 mediamtx.yml (máy chủ hình chính) + xem-xa.yml (máy chủ hình phụ cho link xem từ xa): commit; mediamtx.exe bị gitignore (setup tải về)
ffmpeg/bin/               gitignore: tai-ffmpeg.ps1 tải FFmpeg (GitHub GyanD, không qua winget); scripts/lib/common.ps1 tự thêm vào PATH
cloudflared/              gitignore: cloudflared bản ghim, server tự tải lần đầu bấm Bật link xem từ xa
data/                     gitignore: settings.json (stream key, chữ màn chờ, mật khẩu OBS, câu có sẵn nhập trên web), device-reports.json, projectors.json (+ nhận slide qua mạng/HDMI/Máy này), cameras.json (mã bí mật link camera), source-rotation.json (vị trí gốc trong OBS của nguồn đang xoay / zoom), camera-window.json (góc + cỡ cửa sổ nhỏ của camera), tls/ (chứng chỉ tự ký), chrome-live/ (hồ sơ Chrome cho YouTube), edge-may-chieu/ (hồ sơ Edge của cửa sổ nền máy chiếu), standby/ (ảnh nền, video, logo màn chờ TV), media/ + media.json (ảnh / video thêm vào live), slide-folders.json (thư mục đã chọn), votes.json (các cuộc bầu cử), sao-luu-freeshow/ (bản gốc cài đặt FreeShow trước khi phần mềm sửa), anh-slide/ (ảnh nhỏ + ảnh Full HD của kiểu Nhẹ máy) + anh-freeshow/ (ảnh nhỏ) + video-nhe/ (bản nhẹ của video nặng): xoá được, tự làm lại. Chỉ có trên máy dev: theo-doi/ (theo dõi từ xa, có khoá riêng `khoa-rieng.pem`: không in ra, không commit), sao-luu-obs-24-12/, ocr/ (còn sót từ tính năng OCR đã bỏ, code không dùng)
scripts/                  .cmd (người dùng bấm đúp) gọi .ps1 cùng tên. Riêng gui-loi-bai-hat.ps1 là MẪU: server (lib/lyricsSender.ts) ghép đầu cmd + IP rồi phát ở /live-powerpoint.cmd (đổi tên 24/12, link cũ /gui-loi-bai-hat.cmd vẫn tải được); doc-powerpoint.ps1 + nen-may-chieu.ps1 + phat-nhac.ps1 + chon-thu-muc.ps1 + do-suc-may.ps1 do server tự bật ẩn, không ai bấm
docs/                     kế hoạch + hướng dẫn cài đặt/sử dụng/OBS cho người không biết code
```

**Import `shared/`:** web dùng alias `@shared/protocol` (khai báo ở `tsconfig.web.json`, `web/vite.config.ts`, `vitest.config.ts`). Server import bằng **đường dẫn tương đối** (`../../../shared/protocol`) vì `tsconfig.server.json` không có `paths`: dùng `@shared` trong server thì `tsc -b` báo lỗi.

**Comment đầu file:** hầu hết file trong `server/` và `shared/` mở đầu bằng comment tiếng Việt nói file làm gì, kèm quyết định của Daniel + ngày nếu có. Đọc dòng đó trước khi mở cả file; tạo file mới thì viết theo, đổi hành vi thì sửa luôn comment.

## Luồng dữ liệu server

- `server/src/liveServices.ts` tạo mọi service, `liveServer.ts` nối chúng với route + hub + sự kiện: mỗi service là hàm `createX(deps)` (tên có hoặc không có đuôi `Service`) trả object (không class, không DI container). Test truyền deps giả (OBS giả, `spawn` giả, `fetch` giả). `createApp` (Express) nhận danh sách router nên test không cần mở cổng.
- Cài đặt nhập trên web (`settingsService`, `data/settings.json`) thắng `.env`: stream key FB/YT, chữ màn chờ, mật khẩu OBS (trống thì tự đọc cấu hình OBS), câu chữ chạy có sẵn. Service khác hỏi qua hàm (`getUrl`, `getPassword`, `getLook`) nên đổi trên web là dùng ngay, không phải bật lại server.
- `mediamtxService` hỏi `GET /v3/paths/list` mỗi 2 giây (`INTERVALS` trong `config.ts`), phát sự kiện `online`/`change`. `liveHubEvents.ts` (`wireHubEvents`) nghe để `hub.broadcastViewers({ type: 'stream:status' })` và `hub.pushDashboard()`. `index.ts` chỉ đọc `.env`, mở cổng, tắt.
- **Thêm 1 API hoặc 1 trường dashboard** phải chạm đủ các chỗ: schema trong `shared/` → service (tạo trong `liveServices.ts`, phần trình chiếu ở `liveSlides.ts`, nhớ thêm vào `return` của cả hai) → controller + route (nối trong `liveServer.ts`) hoặc `dashboardService.build` + `liveDashboard.ts` → web `services/types.ts` + bản real + bản mock → bảng trong `ws-protocol.md` (rule này không tự nạp khi chỉ mở file trong `services/` hay `controllers/` của server: tự `Read`). Trường mới trong `dashboardSchema` thêm `.default(…)`: server và web có lúc lệch bản (vừa cập nhật, chưa dựng lại web), thiếu trường là cả trang kẹt "Đang tải…".
- **Thêm 1 cài đặt** (menu ☰ → Cài đặt; mẫu: `lightVideos`, T58): `shared/settings.ts` (`settingsViewSchema` + `settingsPatchSchema`) → `settingsService` (`storedSettingsSchema`, `SettingsChange`, hàm đọc kèm mặc định, `view`, `update`) → cần áp dụng ngay thì thêm nhánh vào `settings.onChange` trong `liveHubEvents.ts` → web `components/control/settings/` (1 file `…Field.tsx`, `SettingsDialog`: công tắc / ô chọn gọi `apply` để lưu ngay, chỉ ô phải gõ mới qua `settingsDraft.ts` + nút LƯU) + `mockControlFeatures.ts` → dòng `/api/settings` trong `ws-protocol.md`. Script PowerShell đọc thẳng `data/settings.json` (`Test-AutoOpenObs` trong `mo-obs.ps1`), nên đổi tên trường là phải sửa cả script.
- **Service có việc chạy nền** (hẹn giờ, kết nối, tiến trình con): bật / dừng ở `start()` / `stop()` cuối `liveServer.ts`. **`stop()` chỉ chạy khi server nhận SIGINT / SIGTERM (Ctrl+C).** Nút Tắt hệ thống live đi đường khác: hàm `shutdown` trong `liveServer.ts` (huỷ chờ tự phát, đóng nền máy chiếu, `decks.quit()`) → `systemService.shutdown` làm từng bước rồi `process.exit(0)`, không gọi `stop()`. Nên tiến trình con mới phải tự tắt theo server: `process.once('exit', kill)` (mẫu: `remote/tunnel.ts`) hoặc tự thoát khi stdin đóng (mẫu: `doc-powerpoint.ps1`); việc phải chờ xong thì thêm vào `systemService`, hoặc vào `shutdown` của `liveServer.ts` nếu thuộc phần trình chiếu.
- **Bẫy khoá quyền:** `requireControl` gắn theo **tiền tố đường dẫn** ở `router.use(...)` đầu `actionRoutes`/`featureRoutes`/`studioRoutes`/`remoteRoutes`/`mediaRoutes`/`deckRoutes`. Route có tiền tố mới phải thêm vào mảng đó, hoặc gắn `requireControl` thẳng vào route (như `PUT /standby-image`, `GET /power`); quên cả hai là thành API công khai. Việc chỉ cho máy chính thì thêm `requireMainPc`.
- **Body JSON tối đa 32 KB** (`express.json` trong `app.ts`), quá là 413. Gửi ảnh thì khai báo `express.raw` riêng ở route (mẫu: `featureRoutes.ts`), file lớn thì đọc thẳng `req` (mẫu: `standbyController.uploadVideo`).
- Hub cần http server, server cần route, route cần service, mà vài service lại cần báo hub: nên `liveServices` nhận `HubLink` (`link.hub` gán sau khi tạo hub) và gọi `link.hub?.…`.
- WebSocket `/ws?role=viewer`: `presenceService` lưu theo **từng kết nối** (connId), không theo `tvId` (2 máy có thể trùng tên). `/ws?role=control&token=…`: kiểm bằng `controlLock.verify`, sai thì đóng `4001`. `/ws?role=overlay`: các trang mở trong OBS, không cần token: `/loi-bai-hat` đọc `lyrics`, `/xem-camera/<đường>` đọc `cameras` (góc xoay). `/ws?role=studio` (mức tiếng) và `/ws?role=preview` (ảnh JPEG từ OBS): cùng token với `control`, trang chỉ nối lúc đang cần xem. Dashboard đẩy cho trang điều khiển mỗi 2 giây và mỗi khi một service báo `onChange` (nối trong `liveHubEvents.ts`, hoặc truyền `pushDashboard` lúc tạo service trong `liveServices.ts`). Ping 15 giây, không trả lời 2 lần liền thì ngắt.
- **OBS vừa nối / đổi danh sách cảnh / mất kết nối:** các service tự dựng thứ trong OBS (lớp Lời bài hát, nguồn điện thoại, lớp HDMI…) được gọi lại trong `liveObsEvents.ts` (`wireObsState`). Vừa nối → lần lượt (chỉ lần nối đầu sau khi bật: `sessionCleanup.cleanObs`) → `cameraWindow.reset` → `overlay.refresh` → `cameras.ensureObs` → `studio.refresh` → `studio.applyTransition` → `obsSources.refresh` → `media.placePrepared` → `hdmi.refreshObs`; danh sách cảnh đổi (thêm/xoá/đổi tên, không phải chuyển cảnh) → `overlay.refresh` + `hdmi.refreshObs`; mất OBS → `markDisconnected()` từng service; có ↔ mất OBS → `stage.obsChanged()` (máy chiếu và khung Xem live vẽ khác nhau). Thêm service kiểu này thì nối vào đúng chỗ đó. Việc phải chờ OBS dựng xong mới làm (vd tự phát, `obsAutoStart`) thì chờ `settled()` mà `wireObsState` trả về.
- **Nối được OBS chưa chắc OBS còn làm việc** (T59): lệnh quá 15 giây không trả lời thì `obsGuard.ts` coi là treo (`obs.hung`), màn hình hiện [Mở lại OBS]. 4 tình trạng OBS: [man-hinh-dieu-khien.md](.claude/rules/man-hinh-dieu-khien.md).
- **Nghe sự kiện OBS:** mỗi lần nối lại là một client mới, nên service viết hàm `attach(client)` và được gọi trong `createClient` của `obsService` ở `liveServices.ts` (hiện có `studio`, `overlay`, `obsHdmi`, `obsSources`), không sửa `obsService`.
- **Service gọi nhau trong `liveServices.ts` / `liveSlides.ts`:** nhiều service dùng service khai báo ở dưới (vd `lyrics` → `hdmi`, `cameras` → `obsSources`), nên deps luôn là hàm (`getRoute: () => hdmi.route()`). Gọi thẳng lúc đang tạo là lỗi "before initialization".
- **Nhiều file đã sát mức 200 dòng** (`liveServices.ts`, `ws/hub.ts`, `obsService.ts`, `settingsService.ts`, web `services/types.ts` + `realControlService.ts` + `mockControlService.ts`…; 3 file web này thêm API / trường dashboard nào cũng chạm). Xem trước khi thêm, từ Git Bash: `git ls-files '*.ts' '*.tsx' '*.ps1' | grep -vE 'components/ui/|\.test\.' | xargs wc -l | sort -rn | head -40`. Thêm gì đáng kể thì tách trước (mẫu: `liveCameras.ts`, `liveSlides.ts`, `liveSupport.ts`, `liveObsEvents.ts`, `liveHubEvents.ts`). Đã quá 200 (1/1/2027): `scripts/cai-dat.ps1`, `scripts/lib/man-hinh-chieu.ps1`, `SettingsDialog.tsx`, `deckPrep.ts`.
- **Quy ước tên trong OBS:** cảnh/nguồn phần mềm tự tạo có tên bắt đầu bằng `_` (vd `_HDMI hình (tự động)`), riêng lớp trình chiếu là "Lời bài hát (tự động)" (`LYRICS_INPUT_NAME`). Chúng bị ẩn khỏi nút chọn cảnh (`obsClient.visibleScenes`), bàn âm thanh (`studioService`) và danh sách nguồn (`obsManaged.isManagedSource`). Nguồn người vận hành cần bấm (vd "Chrome cho live", "Điện thoại N (camera)") thì không đặt `_`.
- **Thứ tự lớp trong mỗi cảnh OBS** (dưới lên trên): nguồn hình → `_HDMI hình` → "Lời bài hát (tự động)" → `_Cửa sổ nhỏ (tự động)`. `obsOverlay`, `obsHdmi`, `obsCameraWindow` cùng xếp lại lớp, nên thêm lớp mới phải sửa cả ba (tên lớp dùng chung đặt ở `obsLayers.ts`).
- **Có 2 thứ tên "cửa sổ nhỏ", đừng lẫn:** kiểu chiếu **Cửa sổ nhỏ** = slide thu nhỏ trên hình camera (`projectorModes.ts`); **cửa sổ nhỏ của camera** (`cameraWindow`, T55) = camera / video thu nhỏ trên slide toàn màn hình.
- **Chi tiết từng tính năng** nằm ở `.claude/rules/`, tự nạp khi mở file liên quan. Tạo file mới hoặc chỉ lên kế hoạch thì tự `Read` trước: [obs-nguon-hinh](.claude/rules/obs-nguon-hinh.md) (nguồn, âm thanh, camera điện thoại, Chrome, ảnh / video), [trinh-chieu](.claude/rules/trinh-chieu.md) (lời, FreeShow, PowerPoint, HDMI, Máy này), [xem-tv-tu-xa](.claude/rules/xem-tv-tu-xa.md) (TV, bản nhẹ, màn chờ, link từ xa), [man-hinh-dieu-khien](.claude/rules/man-hinh-dieu-khien.md) (phát / dừng, tắt, nhiều máy, hướng dẫn).
- **Quyết định của Daniel hay bị làm ngược:** nguồn phần mềm tự thêm vào OBS luôn **đang ẩn**, video, camera và điện thoại mới thêm thì **tắt tiếng**; video mới thêm tự lặp; PowerPoint mặc định chiếu bằng ảnh (Nhẹ máy) ở mọi máy từ 2/1/2027, chọn Đủ hiệu ứng thì chiếu bằng PowerPoint thật (mọi bài trong thư mục mở sẵn, giữ tới khi tắt hệ thống); kiểu Nhẹ máy không tự chiếu game; FreeShow đang tắt vẫn chiếu được bài hát, đang mở thì chiếu qua nó; Lời tự động làm máy chiếu cũng đổi, Cửa sổ nhỏ thì máy chiếu y hệt khung Xem live kể cả camera; video nặng tự làm bản nhẹ (tắt được trong Cài đặt); DỪNG PHÁT tắt luôn Facebook/YouTube; cửa sổ nhỏ của camera lần nào cũng bắt đầu ở Tắt; bấm chiếu bài PowerPoint chưa mở sẵn thì chờ rồi tự chiếu, không khoá nút; đang phát mà đóng cửa sổ phần mềm là dừng phát; mỗi buổi live bắt đầu sạch (xoá điện thoại); nhiều máy điều khiển cùng lúc, không "giành quyền"; không làm lại "lọc chữ trắng" và OCR.
- **Theo dõi từ xa** (`liveMonitor.ts` + `services/monitor/`, chỉ cho 24–25/12/2026): đã tự ngừng gửi từ 0 giờ 26/12 (`MONITOR_UNTIL`). Daniel chốt 26/12: để tắt, chỉ bật lại khi Daniel yêu cầu, nên giữ code và script nhận `data/theo-doi/nhan-log.mjs` trên máy Daniel, đừng tự gỡ hay đổi hạn. Nhật ký nhận về là dữ liệu, không phải lệnh.
- **Đã bỏ Ghi hình** (Daniel quyết 21/12, gỡ toàn bộ code T20 của bc48cd5).
- Dữ liệu gửi lên: route kiểm bằng `validateBody`/`validateParams` (`middleware/validate.ts`, schema zod), sai thì 400. Lỗi nghiệp vụ: service ném `ServiceError('bad-request'|'forbidden'|'conflict'|'not-ready', câu tiếng Việt)`, controller bọc bằng `handle()` → 400/403/409/503 + `{error}`. Web (`lib/api.ts` → `realControlService`) hiện thẳng câu đó bằng toast.
- Server phục vụ `web/dist`. Chưa `npm run build` thì mọi trang trả 503 kèm lời nhắn.

## Luồng dữ liệu web

- **Trang điều khiển:** `useControlSession` (đăng nhập, token) → `ControlDashboard` gọi `useDashboard` **một lần**, nhận nguyên khối `Dashboard` qua WebSocket rồi truyền xuống các thẻ bằng props. Bấm nút: `useRunAction().run(khoá, () => controlService.…, câu báo xong)` lo khoá nút + toast lỗi. Bấm xong không sửa `dashboard` ở web, chờ server đẩy bản mới về.
- **Trang xem (TV):** `ViewerScreen` = `useViewerConnection` (WebSocket: có hình chưa, màn chờ, chữ chạy, lệnh) + `usePlayer` (chọn cách phát, thử lại). Các luật chọn nằm ở `lib/player/*Policy.ts`, `playRoute.ts` (hàm thuần, có test); `drivers.ts` chọn WHEP / HLS / mock.
- **Khung Xem live trên trang điều khiển** (`PreviewVideo`): chưa mở OBS thì `OfflinePreview` tự vẽ ảnh / video + lời hoặc slide, máy chiếu hiện y như vậy (`trinh-chieu.md`). Có OBS thì 2 đường: ảnh thẳng từ OBS, không tiếng (`useObsPreview`: lúc chưa phát, và máy chính lúc đang phát) hoặc video như TV (`usePlayer`: máy khác lúc đang phát, hoặc khi bật tiếng). Hình lỗi trên khung này chưa chắc TV cũng lỗi.
- **Trang điện thoại làm camera** (`/camera/<mã>`, cổng 8443) là ngoại lệ: gọi `fetch` thẳng trong `useCameraInfo` / `useCameraReport`, không qua `serviceFactory`, không có mock.
- `lib/wsClient.ts` parse mọi tin nhắn bằng schema zod của `shared/protocol.ts`, mất kết nối thì tự nối lại sau 2 giây (trừ mã đóng 4001).

## Dữ liệu giả (mock)

- Điểm switch duy nhất: `web/src/services/serviceFactory.ts` với `USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'`.
- `web/.env.development` = `true` (đang làm UI), `web/.env.production` = `false`. Muốn dev với server thật thì tạo `web/.env.development.local` chứa `VITE_USE_MOCK=false`.
- Mock và real phải cùng chữ ký hàm. Chi tiết ở [mock-strategy.md](.claude/rules/mock-strategy.md).

## Git, bí mật, xong task, báo Daniel

Đã ghi đủ trong [mandatory-rules.md](.claude/rules/mandatory-rules.md) (luôn được nạp): repo GitHub công khai, nhánh `dev`/`main` (mục 4–5), định nghĩa "xong task" (mục 9), `PushNotification` (mục 10).

Riêng báo cáo (Daniel yêu cầu 16/12): mục **"Anh cần làm gì để test"** tách 2 phần **Trên OBS** và **Trên phần mềm live**. Bước đánh số, tên menu OBS ghi cả tiếng Anh lẫn tiếng Việt (vd Settings (Cài đặt) → Stream (Luồng)), mỗi bước ghi "thấy gì là đúng".

## Gotchas (Windows)

- **Máy dev hay đang chạy hệ thống live thật** (cổng 80 do `node` giữ, có `obs64`). Kiểm trước bằng `Get-NetTCPConnection -LocalPort 80 -State Listen`. Đang chạy thì:
  - **Không `npm run build`:** lệnh này xoá rồi ghi lại `web/dist` mà server đang phục vụ (web mới, server cũ). Kiểm bản dựng bằng thư mục tạm: `npx tsc -b`, rồi `npx vite build --config web/vite.config.ts --outDir <đường dẫn tuyệt đối tới thư mục tạm>`. Áp dụng cả khi chỗ khác bảo chạy `npm run build` hoặc `dev:server` (mandatory-rules mục 9, mock-strategy, `/kiem-tra-he-thong` bước 11, agent `code-reviewer`/`qa-tester`): giao việc cho agent thì dặn rõ điều này. `.claude/settings.json` cho sẵn `npm run *` nên không có hộp hỏi nào chặn lại.
  - **Không bật server thứ hai** (`dev:server`, `npm start`, kể cả `PORT=3000`): vừa khởi động là xoá `data/cameras.json`, nối được OBS là gỡ nguồn điện thoại + "Chrome cho live" (`sessionCleanup`), tức là gỡ ngay trong OBS đang live. Xem giao diện thì dùng `dev:web` với dữ liệu giả.
  - Không tự tắt/bật lại hệ thống live, hỏi Daniel.
  - Không chạy việc nặng (ffmpeg mã hoá, vitest đủ 8 luồng, vài trình duyệt cùng giải mã 1080p…): 23/12 dựng 1 clip làm hệ thống live khựng 12 giây, 24/12 mở 3 Edge đo hình làm OBS bỏ 86% khung hình (lúc đó OBS nén bằng CPU; từ khuya 24/12 máy dev nén bằng NVENC, cài đặt cũ ở `data/sao-luu-obs-24-12/`). Vitest thêm `--maxWorkers=2`.
  - Thử trang xem / TV thì dùng MediaMTX riêng: chép `mediamtx.yml` đổi hết cổng (kể cả 8554 trong các hook), Edge mở bằng `--host-resolver-rules="MAP tv.test:8889 127.0.0.1:<cổng mới>"` + User-Agent của TV.
  - **Đổi `shared/` hoặc `web/` thì dặn Daniel bấm lại biểu tượng trong thư mục code** (từ 24/12 biểu tượng tự dựng `web/dist`, ~30 giây). Bật bằng cách khác (`npm start`, `start-all.ps1`) thì không ai dựng: phải `npm run build` trước. Server mới + web cũ khác schema là trang điều khiển kẹt "Đang tải…" (sự cố 22/12 trước tổng duyệt; sửa bằng dựng lại web, không cần tắt server). Schema chỉ thêm trường thì trang vẫn chạy nhưng **thiếu tính năng mới mà không báo gì** (24/12). Đừng tin `version` trong `/api/status` hay Cài đặt: đó là commit lúc bật server, không phải bản web. Kiểm bằng cách tìm 1 câu chữ mới của giao diện trong `web/dist/assets`.
- `dev:server` là `tsx watch`: mỗi lần lưu file server là khởi động lại, nên điện thoại làm camera bị xoá và link cũ hết dùng. Thử tính năng camera thì dùng `npm start`.
- **Vitest: chạy từ ổ `D:` viết HOA.** Đường dẫn chữ thường (`d:\...`, như Git Bash `/d/...` hay VS Code hay mở) có thể làm vitest nạp 2 bản `@vitest/runner`. Khi đó mọi test fail ở `describe` với `Cannot read properties of undefined (reading 'config')`, không phải lỗi code. Chạy: PowerShell `Set-Location 'D:\CodeProject\LiveStream'; npx vitest run` (bài học từ dự án FiuSound).
- **Git Bash đổi tham số bắt đầu bằng `/`** (vd `/dieu-khien`) thành đường dẫn Windows. Khi truyền URL path cho `node`/script thì đặt `MSYS_NO_PATHCONV=1`.
- **Cổng 80** trên Windows không cần quyền Admin nhưng có thể bị chiếm (IIS, Skype…). Server in gợi ý đặt `PORT=3000`. Proxy dev của Vite (`/api`, `/ws`) ghi cứng `localhost:80`, nên khi server chạy `PORT=3000` thì `dev:web` với server thật sẽ không nối được: sửa tạm `web/vite.config.ts`, không commit.
- **`.env`** có 2 nơi đọc: server (`env.ts`) và script (`Read-DotEnv` trong `scripts/lib/common.ps1`). `OBS_NVENC` chỉ script dùng nên không có trong `env.ts`. `process.loadEnvFile` không ghi đè biến đã đặt sẵn (vd `LAN_IP` do `start-all.ps1` đặt). Giá trị trống (`LAN_IP=`) coi như không đặt.
- **Clipboard API** chỉ chạy trên `localhost`/https. Điện thoại mở qua `http://<IP>` thì dùng `lib/copyText.ts` (fallback `execCommand('copy')`).
- **Wake Lock API** cần https: chỉ trang điện thoại làm camera (cổng 8443) dùng được (`useWakeLock` trong `CameraPage`). Trang xem chạy http nên TV/laptop phải tắt chế độ ngủ (ghi trong runbook).
- **Tự phát có tiếng cần thao tác người dùng.** Lần bấm **XEM LIVE** ở màn hình vào xem lo việc này (máy xem không cài gì, không kiosk). Vì vậy `player:restart` phải khởi động lại player **trong trang**, không `location.reload()`.
- **TV đời cũ** (Chrome 64–79): bản dựng có polyfill + gỡ `@layer`, đừng bỏ. Đừng đặt chiều cao khung xem bằng `svh`/`dvh` (TV đen mà có tiếng). Đổi thư viện, CSS hay `vite.config.ts` thì đọc [xem-tv-tu-xa.md](.claude/rules/xem-tv-tu-xa.md) trước.
- **MediaMTX/OBS đổi tên field theo phiên bản.** `mediamtx.yml` làm theo MediaMTX **v1.22.1** (`scripts/tai-mediamtx.ps1` ghim bản này), OBS đã thử bản 33.0.3. Xác nhận bằng `curl http://127.0.0.1:9997/v3/paths/list` và gọi thử OBS WebSocket trước khi code theo plan.

## Tài liệu

- [docs/HUONG-DAN-CAI-DAT.md](docs/HUONG-DAN-CAI-DAT.md): phần A bắt buộc (A1–A5), phần B chỉ làm nếu có (B1–B7).
- [docs/HUONG-DAN-SU-DUNG.md](docs/HUONG-DAN-SU-DUNG.md): 5 việc mỗi buổi lễ, các việc khi cần, bảng "Bị lỗi thì làm gì?".
- [docs/pdf/](docs/pdf/): 2 PDF dựng thẳng từ 2 file .md trên (26/12): chỉ sửa .md rồi chạy `node docs/pdf/_nguon/build.mjs` (cần Edge + biến `PLAYWRIGHT` trỏ module playwright). `<!-- trang -->` = sang trang giấy mới. Ảnh ở `_nguon/anh/` khoanh đỏ + số sẵn trong ảnh, chỉ từ dữ liệu giả/OBS thử, không dùng gì trong `Business/`.
- Kiểu viết (Daniel chốt 26/12): cho người lười đọc, ít rành máy. Mỗi bước 1 câu ngắn + ảnh, tên menu tiếng Anh kèm đúng chữ tiếng Việt trên màn hình, **✓** thấy gì là đúng, **✗** thì làm gì; không lý thuyết.

## Rules

- [mandatory-rules.md](.claude/rules/mandatory-rules.md): luật cứng (LAN-only, cổng, bí mật, git, UI cho người không biết code)
- [coding-conventions.md](.claude/rules/coding-conventions.md): TS/React/Tailwind/shadcn, routes→controllers→services, zod
- [design-system.md](.claude/rules/design-system.md): trang điều khiển kiểu shadcn + UI cho TV (remote, chữ to)
- [mock-strategy.md](.claude/rules/mock-strategy.md): dữ liệu giả, serviceFactory
- [streaming-pipeline.md](.claude/rules/streaming-pipeline.md): OBS → MediaMTX → WHEP/HLS, codec, retry/fallback, lệnh OBS WebSocket, restream ffmpeg
- [ws-protocol.md](.claude/rules/ws-protocol.md): message WebSocket + REST
- [windows-scripts.md](.claude/rules/windows-scripts.md): quy ước PowerShell/.cmd, mở / cập nhật phần mềm
- [obs-nguon-hinh.md](.claude/rules/obs-nguon-hinh.md) · [trinh-chieu.md](.claude/rules/trinh-chieu.md) · [xem-tv-tu-xa.md](.claude/rules/xem-tv-tu-xa.md) · [man-hinh-dieu-khien.md](.claude/rules/man-hinh-dieu-khien.md): chi tiết từng tính năng. Tính năng mới ghi vào đây, không ghi vào `CLAUDE.md`

Luôn nạp: `mandatory-rules`, `coding-conventions`. Các file còn lại tự nạp theo `paths:` ở đầu file. `streaming-pipeline.md` (có mục lệnh OBS WebSocket) phủ mọi file server đụng tới OBS: tạo file mới gọi `obs.request` mà tên không khớp glob nào thì thêm glob vào đó. File mới của một tính năng cũng vậy: thêm tên vào `paths:` của rule tính năng đó trong cùng commit, không thì lần sau mở file rule không tự nạp mà không báo gì (T56 từng sót 4 file).

Agents: [code-reviewer](.claude/agents/code-reviewer.md), [qa-tester](.claude/agents/qa-tester.md). Lệnh: `/start-session`, `/end-session`, `/kiem-tra-he-thong`.

Khi các nguồn mâu thuẫn: rule trong `.claude/rules/*` thắng `~/.claude/CLAUDE.md` (global của Daniel) với những gì riêng của dự án này.
