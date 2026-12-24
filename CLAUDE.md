# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**LiveStream** (tên hiển thị: **Live Nhà Thờ**): phát **hình + tiếng realtime** từ phòng nhóm chính của nhà thờ tới TV ở 4 tầng và khu ngoài trời qua **mạng nội bộ (LAN/wifi)**, trễ < 1 giây, không phụ thuộc internet. Đồng thời phát được lên Facebook/YouTube. Dùng cho mọi chương trình của nhà thờ. Bản đầu đã chạy thật **đêm Giáng sinh 24/12/2026**; lỗi gặp trong buổi + việc đề nghị sửa (C1–C9, chờ Daniel duyệt) ở [docs/NHAT-KY-LOI-2026-12-24.md](docs/NHAT-KY-LOI-2026-12-24.md).

**Người vận hành là thành viên nhà thờ không biết code.** Mọi thao tác phải là bấm đúp biểu tượng Desktop hoặc bấm nút to trên **một** trang web. Chữ trên UI viết bằng lời đời thường. Thuật ngữ kỹ thuật chỉ nằm trong mục "Chi tiết kỹ thuật".

- **Kế hoạch + checklist tiến độ (nguồn sự thật cho scope, các task `T<số>`):** [docs/KE-HOACH-TRIEN-KHAI.md](docs/KE-HOACH-TRIEN-KHAI.md). File dài: `Grep "^### T"` để tìm task rồi `Read` đúng đoạn.
- **Nhật ký tiến độ:** [.claude/progress-log.md](.claude/progress-log.md) (`/start-session` đọc, `/end-session` ghi).
- **Quy tắc theo chủ đề:** `.claude/rules/`. File có `paths:` chỉ nạp khi chạm file khớp.

## Kiến trúc

```
Mixer → soundcard USB ─┐
Camera USB 1..n ───────┼→ OBS ◄── OBS WebSocket :4455 (bắt đầu/dừng phát, đổi cảnh) ── Node server
                       │   │ WHIP http://127.0.0.1:8889/live/whip (H264 baseline + Opus)
                       │   ▼
                       │  MediaMTX ── "live" → WebRTC/WHEP :8889 (<1s) → TV/laptop + khung Xem live
                       │           ── runOnAvailable ffmpeg Opus→AAC → "live-aac" → HLS :8888 (~5s) → TV không có WebRTC
                       │           ── runOnDemand ffmpeg 480p → "live-low" → WHEP: bản nhẹ cho điện thoại / mạng yếu
                       │           ── runOnDemand ffmpeg 480p / 720p → "live-xa" / "live-xa-720" → HLS: đường dự phòng của người xem từ xa (1080p lấy thẳng "live-aac"); "live-xa" cả cho TV mạng yếu
                       │           ── máy chủ hình phụ xem-xa.yml (chỉ khi bật link) → WebRTC nối thẳng ↔ người xem từ xa (UDP, trễ thấp)
                       │           ── API :9997 (chỉ localhost)
                       └→ Node server :80 → web React (/ , /dieu-khien , /kiem-tra , /loi-bai-hat , /xem-camera/<đường>) + WebSocket /ws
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
npm run lint         # eslint, bỏ qua web/src/components/ui (shadcn sinh)
npx tsc -b           # chỉ kiểm kiểu (3 project: tsconfig.web / .server / .node)
```

Chạy 1 file test hoặc lọc theo tên: dùng PowerShell từ ổ `D:` viết HOA (xem Gotchas, Git Bash `/d/...` làm vitest báo lỗi giả):

```powershell
Set-Location 'D:\CodeProject\LiveStream'; npx vitest run server/src/ws/hub.test.ts
Set-Location 'D:\CodeProject\LiveStream'; npx vitest run server/src/services/presenceService.test.ts -t "tên"
```

Chỉ `-t` mà không kèm file thì vitest vẫn nạp mọi file test (~14 giây so với ~1 giây).

Vitest chạy môi trường `node` (không jsdom) và chỉ nạp `*.test.ts` trong `web/src`, `server/src`, `shared` (file `.test.tsx` sẽ không chạy): chỉ test logic thuần, chưa có test component React.

- Luồng test khi chưa có OBS/camera: chạy `scripts/start-all.ps1` trước (cần MediaMTX), rồi `scripts/test-stream.ps1` (ffmpeg phát test pattern + tiếng 440 Hz vào `rtsp://127.0.0.1:8554/live`), xem ở `http://<IP>:8889/live`.
- Cài máy chính (1 lần, Admin): `Cai-dat.cmd` → `cai-dat.ps1`: winget Git/Node/OBS → clone nhánh `main` vào `C:\LiveStream` → `.env` từ `.env.example` → tải MediaMTX + FFmpeg → `npm ci` + build → mở firewall → bật OBS WebSocket (`lib/obs-websocket.ps1`) → tạo biểu tượng. Từng bước + script cho người kỹ thuật: [windows-scripts.md](.claude/rules/windows-scripts.md).
- **Cửa sổ chờ có logo** (Daniel chốt 23/12, thay cửa sổ cmd khi mở / cập nhật / cài): `.cmd` → `man-hinh-cho.ps1 -Viec mo|cap-nhat|cap-nhat-web|cai-dat` (WPF; phần vẽ ở `man-hinh-cho-ve.ps1` + `.xaml`) chạy script thật **ẩn** với `-NonInteractive`, nhận tiến độ qua `lib/giao-dien.ps1`. Thiếu Git/Node/OBS: `lib/phan-mem.ps1`. Luật khi sửa script: [windows-scripts.md](.claude/rules/windows-scripts.md).
- **Bấm biểu tượng khi đang mở sẵn** (Daniel chốt 24/12): `lib/cua-so.ps1` đưa cửa sổ đang có trên taskbar lên (lỡ đóng thì mở lại), không tắt/bật gì; hệ thống hỏng mới khởi động đầy đủ như dòng dưới. **Máy dev** (nhánh khác `main`, sửa 24/12, `lib/ban-moi.ps1`): code mới hơn bản đang chạy và không phát sóng thì bấm biểu tượng là tự dựng lại `web/dist` + khởi động lại; nhánh `main` không bao giờ tự làm. Bấm đúng biểu tượng trong `D:\CodeProject\LiveStream`: biểu tượng trên Desktop máy dev có thể trỏ vào bản cài thử `C:\LiveStream` (`main`, cũ hơn).
- Biểu tượng "Live Nhà Thờ" (logo `scripts/live-nha-tho.ico`; Desktop + bản dự phòng trong thư mục phần mềm; cập nhật tự đổi biểu tượng tên cũ "BẬT HỆ THỐNG LIVE" đã có, không tạo thêm) = `Bat-he-thong-live.cmd` → cửa sổ chờ → `bat-he-thong-live.ps1` → dọn tiến trình cũ (`lib/don-tien-trinh.ps1`: đóng OBS, tắt node/MediaMTX/ffmpeg sót, hỏi trước khi đóng phần mềm lạ giữ cổng; đang phát thì hỏi Y) → `start-all.ps1` (MediaMTX + server chạy ẩn, log ở `logs/`: `server.log`, `server.err.log` (cảnh báo + lỗi), `mediamtx.log`; đặt `LAN_IP` + `MTX_WEBRTCADDITIONALHOSTS`) → OBS đang nén bằng CPU mà máy có card NVIDIA thì tự chuyển sang NVENC (`lib/obs-nen-hinh.ps1`, Daniel chốt 25/12; cài đặt cũ ở `data/sao-luu-obs/`, `.env` `OBS_NVENC=0` để tắt) → mở OBS → mở `/dieu-khien` bằng Edge chế độ ứng dụng. Dừng: `stop-all.ps1` (taskkill cả cây tiến trình).
- Cập nhật từ web (menu ☰ → Cài đặt): `updateService` (`GET/POST /api/update`, POST chỉ máy chính) mở cửa sổ chờ (`-Viec cap-nhat-web`, chạy ẩn `cap-nhat.ps1 -TuWeb`) qua `cmd /c start` (không là con của server nên `stop-all` không tắt nhầm) → cập nhật xong tự chạy `bat-he-thong-live.ps1 -KhongMoTrang`. Trang web chờ `/api/status` (có `version`) tắt rồi bật lại thì tự tải lại.
- Giả lập tình huống khi dùng mock: `/dieu-khien?pin=1&obs=off`, `?mediamtx=down`, `?internet=slow`… (đủ danh sách ở [mock-strategy.md](.claude/rules/mock-strategy.md)). Chạy cả bản thật: `?season=christmas|normal`, `?mode=hls` (ép HLS).

## Cấu trúc

```
shared/protocol.ts        zod schema + type mọi message WS và body REST (NGUỒN SỰ THẬT); xuất lại settings.ts (Cài đặt, câu có sẵn, máy điều khiển), lyrics.ts (trình chiếu; xuất lại tiếp hdmi.ts + projectorModes.ts), lyricsDelay.ts (lời về chậm + lý do), obsSources.ts (nguồn của cảnh đang phát; xuất lại tiếp rotation.ts), slideKind.ts (phân loại slide), studio.ts (bàn âm thanh, kiểu chuyển cảnh, điện thoại làm camera; xuất lại tiếp cameraQuality.ts), remoteView.ts (link xem từ xa), standby.ts (màn chờ TV), streamHealth.ts (hình giật do máy chính), update.ts (cập nhật từ web) và viewer.ts (máy xem, chất lượng đường truyền). tvList.ts và previewFrame.ts (hình nhị phân của WebSocket `role=preview`) không được xuất lại: import thẳng (`@shared/tvList`, `@shared/previewFrame`)
server/src/               index.ts (mở cổng, tắt) liveServices.ts (tạo service) liveSupport.ts (service phụ: /kiem-tra, cập nhật, màn chờ, đo hình giật) liveServer.ts (nối route + hub) liveObsEvents.ts (OBS vừa nối / đổi cảnh / mất) liveCameras.ts (điện thoại làm camera + cổng https 8443) liveHubEvents.ts (service đổi → báo qua WebSocket) liveRemote.ts (link xem từ xa) liveMonitor.ts (theo dõi tạm 24–25/12) app.ts (Express) env.ts config.ts · routes/ → controllers/ → services/ (freeshow/, projectors/, remote/, monitor/) · https/ · middleware/ · ws/ (hub, studioPush, previewPush) · lib/
web/src/                  pages/ (+ CameraPage /camera, CameraViewPage /xem-camera, RemoteViewPage /xem) components/{ui,viewer,control,control/{projector,studio,sources,settings,standby,guide,remote},overlay,camera,devicecheck,remote} services/ mocks/ lib/ (player/ = WHEP + HLS) hooks/ config.ts
mediamtx/mediamtx.yml     commit; mediamtx.exe bị gitignore (setup tải về)
ffmpeg/bin/               gitignore: tai-ffmpeg.ps1 tải FFmpeg (GitHub GyanD, không qua winget); scripts/lib/common.ps1 tự thêm vào PATH
cloudflared/              gitignore: cloudflared bản ghim, server tự tải lần đầu bấm Bật link xem từ xa
data/                     gitignore: settings.json (stream key, chữ màn chờ, mật khẩu OBS, câu có sẵn nhập trên web), device-reports.json, projectors.json (+ nhận slide qua mạng/HDMI), cameras.json (mã bí mật link camera), source-rotation.json (vị trí gốc trong OBS của nguồn đang xoay), tls/ (chứng chỉ tự ký), chrome-live/ (hồ sơ Chrome cho YouTube), standby/ (ảnh nền, video, logo màn chờ TV)
scripts/                  .cmd (người dùng bấm đúp) gọi .ps1 cùng tên. Riêng gui-loi-bai-hat.ps1 là MẪU: server (lib/lyricsSender.ts) ghép đầu cmd + IP rồi phát ở /live-powerpoint.cmd (đổi tên 24/12, link cũ /gui-loi-bai-hat.cmd vẫn tải được)
docs/                     kế hoạch + hướng dẫn cài đặt/sử dụng/OBS cho người không biết code
```

**Import `shared/`:** web dùng alias `@shared/protocol` (khai báo ở `tsconfig.web.json`, `web/vite.config.ts`, `vitest.config.ts`). Server import bằng **đường dẫn tương đối** (`../../../shared/protocol`) vì `tsconfig.server.json` không có `paths`: dùng `@shared` trong server thì `tsc -b` báo lỗi.

**Comment đầu file:** hầu hết file trong `server/` và `shared/` mở đầu bằng comment tiếng Việt nói file làm gì, kèm quyết định của Daniel + ngày nếu có. Đọc dòng đó trước khi mở cả file; tạo file mới thì viết theo, đổi hành vi thì sửa luôn comment.

## Luồng dữ liệu server

- `server/src/liveServices.ts` tạo mọi service, `liveServer.ts` nối chúng với route + hub + sự kiện: mỗi service là hàm `createXService(deps)` trả object (không class, không DI container). Test truyền deps giả (OBS giả, `spawn` giả, `fetch` giả). `createApp` (Express) nhận danh sách router nên test không cần mở cổng.
- Cài đặt nhập trên web (`settingsService`, `data/settings.json`) thắng `.env`: stream key FB/YT, chữ màn chờ, mật khẩu OBS (trống thì tự đọc cấu hình OBS), câu chữ chạy có sẵn. Service khác hỏi qua hàm (`getUrl`, `getPassword`, `getLook`) nên đổi trên web là dùng ngay, không phải bật lại server.
- `mediamtxService` hỏi `GET /v3/paths/list` mỗi 2 giây (`INTERVALS` trong `config.ts`), phát sự kiện `online`/`change`. `liveServer.ts` nghe để `hub.broadcastViewers({ type: 'stream:status' })` và `hub.pushDashboard()`. `index.ts` chỉ đọc `.env`, mở cổng, tắt.
- **Thêm 1 API hoặc 1 trường dashboard** phải chạm đủ các chỗ: schema trong `shared/` → service (tạo trong `liveServices.ts`, nhớ thêm vào `return`) → controller + route (nối trong `liveServer.ts`) hoặc `dashboardService.build` → web `services/types.ts` + bản real + bản mock → bảng trong `ws-protocol.md`.
- **Bẫy khoá quyền:** `requireControl` gắn theo **tiền tố đường dẫn** ở `router.use([...])` đầu `actionRoutes`/`featureRoutes`/`studioRoutes`/`remoteRoutes`. Route có tiền tố mới phải thêm vào mảng đó, hoặc gắn `requireControl` thẳng vào route (như `PUT /standby-image`); quên cả hai là thành API công khai. Việc chỉ cho máy chính thì thêm `requireMainPc`.
- **Body JSON tối đa 32 KB** (`express.json` trong `app.ts`), quá là 413. Gửi ảnh thì khai báo `express.raw` riêng ở route (mẫu: `featureRoutes.ts`), file lớn thì đọc thẳng `req` (mẫu: `standbyController.uploadVideo`).
- Hub cần http server, server cần route, route cần service, mà vài service lại cần báo hub: nên `liveServices` nhận `HubLink` (`link.hub` gán sau khi tạo hub) và gọi `link.hub?.…`.
- WebSocket `/ws?role=viewer`: `presenceService` lưu theo **từng kết nối** (connId), không theo `tvId` (2 máy có thể trùng tên). `/ws?role=control&token=…`: kiểm bằng `controlLock.verify`, sai thì đóng `4001`. `/ws?role=overlay`: các trang mở trong OBS, không cần token: `/loi-bai-hat` đọc `lyrics`, `/xem-camera/<đường>` đọc `cameras` (góc xoay). Dashboard đẩy cho trang điều khiển mỗi 2 giây và mỗi khi một service báo `onChange` (nối trong `liveServer.ts`, hoặc truyền `pushDashboard` lúc tạo service trong `liveServices.ts`). Ping 15 giây, không trả lời 2 lần liền thì ngắt.
- **OBS vừa nối / đổi danh sách cảnh / mất kết nối:** các service tự dựng thứ trong OBS (lớp Lời bài hát, nguồn điện thoại, lớp HDMI…) được gọi lại trong `liveObsEvents.ts` (`wireObsState`). Vừa nối → lần lượt (chỉ lần nối đầu sau khi bật: `sessionCleanup.cleanObs`) → `overlay.refresh` → `cameras.ensureObs` → `studio.refresh` → `studio.applyTransition` → `obsSources.refresh` → `hdmi.refreshObs`; danh sách cảnh đổi (thêm/xoá/đổi tên, không phải chuyển cảnh) → `overlay.refresh` + `hdmi.refreshObs`; mất OBS → `markDisconnected()` từng service. Thêm service kiểu này thì nối vào đúng chỗ đó.
- **Nghe sự kiện OBS:** mỗi lần nối lại là một client mới, nên service viết hàm `attach(client)` và được gọi trong `createClient` của `obsService` ở `liveServices.ts` (hiện có `studio`, `overlay`, `obsHdmi`, `obsSources`), không sửa `obsService`.
- **Service gọi nhau trong `liveServices.ts`:** nhiều service dùng service khai báo ở dưới (vd `lyrics` → `hdmi`), nên deps luôn là hàm (`getRoute: () => hdmi.route()`). Gọi thẳng lúc đang tạo là lỗi "before initialization".
- `liveServices.ts`, `ws/hub.ts`, `obsService.ts`, `freeshowConnection.ts`, `shared/protocol.ts`, web `hooks/usePlayer.ts`, `services/realControlService.ts` đã ở mức ~200 dòng: thêm gì đáng kể thì tách trước (mẫu: `liveCameras.ts`, `liveSupport.ts`, `liveObsEvents.ts`, `liveHubEvents.ts`).
- **Quy ước tên trong OBS:** cảnh/nguồn phần mềm tự tạo có tên bắt đầu bằng `_` (vd `_HDMI hình (tự động)`), riêng lớp trình chiếu là "Lời bài hát (tự động)" (`LYRICS_INPUT_NAME`). Chúng bị ẩn khỏi nút chọn cảnh (`obsClient.visibleScenes`), bàn âm thanh (`studioService`) và danh sách nguồn (`obsManaged.isManagedSource`). Nguồn người vận hành cần bấm (vd "Chrome cho live", "Điện thoại N (camera)") thì không đặt `_`.
- **Nguồn phần mềm tự thêm vào cảnh đang phát** (Daniel chốt 22/12): luôn thêm **đang ẩn** (`sceneItemEnabled: false`), người vận hành bấm nút ở "Nguồn trong cảnh" mới lên sóng; lớp Lời bài hát/HDMI tự nằm trên nhờ sự kiện `SceneItemCreated`. Chrome: `services/liveChrome.ts` (Window Capture kiểu WGC, co vừa khung bằng `OBS_BOUNDS_SCALE_INNER`, chụp danh sách cửa sổ OBS trước khi mở Chrome rồi chờ cửa sổ YouTube mới, đếm theo số cửa sổ cùng tiêu đề; OBS đang thu Desktop Audio thì không bật `capture_audio` để khỏi đôi tiếng). Điện thoại: `services/cameraObs.ts`.
- **Thiết bị trình chiếu** (18/12): `lyricsService` ghép `projectors/projectorRegistry` (máy + slide/ảnh nhận từ PowerPoint REST và `freeshow/freeshowService`), `projectorStore` (máy lên hình + cách hiện từng máy, `data/projectors.json`) và `projectorDisplay` (hàm thuần → `OverlayDisplay`). Phân loại slide "Lời tự động" ở `shared/slideKind.ts`: mục chương trình ("Cầu Nguyện Khai Lễ", "Đọc Kinh Thánh: Giăng 1: 1-14", "Diễn Văn I: …") hiện dải tựa đề như tên bài hát (Daniel chốt 23/12); bìa chương trình và câu hỏi giao lưu vẫn ẩn. FreeShow (`services/freeshow/`): quét cổng 5511 cả dải /24 của mọi card mạng; FreeShow 1.6.8 không tự báo đổi slide nên server phải **hỏi** (`freeshowPoll.ts`, sửa 23/12): câu nhẹ `REQUEST_PROGRESS` (0,8 KB, có số thứ tự slide) mỗi 0,4 giây, cùng bài thì đổi lời ngay từ dữ liệu bài đã có. **Đừng hỏi `OUT` theo nhịp nhanh:** mỗi lần hỏi, FreeShow gửi cả bài hát + ảnh nền video 200–860 KB cho mọi máy đang nối, nghẽn wifi và lời trễ dồn vài giây; `OUT` chỉ để biết đang chiếu bài nào (bài đổi, slide đứng yên, 10 giây 1 lần). Ảnh slide chụp từng tấm (`freeshowSnapshot.ts`, lệnh `OUTPUT_FRAME`, FreeShow không hiện thông báo chụp màn hình); FreeShow không trả lời mới quay về nhận theo đợt (`freeshowBurst.ts`). Không nhận ảnh liên tục vì làm nghẽn wifi. `obsOverlay.ts` tự thêm Browser Source `/loi-bai-hat` vào mọi cảnh OBS và giữ nó trên cùng (Daniel chốt 20/12); bị xoá trong OBS giữa buổi (`SceneItemRemoved`/`InputRemoved`) thì tự thêm lại (22/12). Phía web, `components/overlay/*` dùng đơn vị `cqw` nên cùng component vẽ trang `/loi-bai-hat` trong OBS lẫn khung xem trước trên trang điều khiển.
- **Bàn âm thanh + chuyển cảnh** (18/12; tab Phòng phát đã bỏ 22/12, bàn âm thanh nay ở nút loa `SoundButton`; kiểu chuyển nằm trong Cài đặt): `studioService` nghe sự kiện OBS qua `attach` (client đăng ký thêm `InputVolumeMeters`). Kiểu chuyển (`settings.transition`, mặc định mờ dần) dùng cho cả đổi cảnh (`studioService.applyTransition`, đặt lại mỗi lần OBS vừa nối) lẫn **đổi nguồn**: OBS chỉ tự mờ khi đổi cảnh nên `services/sourceFade.ts` gắn tạm bộ lọc màu rồi đổi độ mờ từng khung hình bằng lô lệnh `obs.batch` (SerialFrame), xong luôn gỡ bộ lọc. Mức tiếng đi qua WebSocket `role=studio` (`ws/studioPush.ts`), chỉ chạy khi bảng âm thanh đang mở.
- **Điện thoại làm camera** (18/12): `liveCameras.ts` ghép `cameraService` (tối đa 8 máy, mã link 6 ký tự, `data/cameras.json`), `https/cameraRoutes.ts` (cổng 8443: kiểm mã rồi chuyển tiếp WHIP tới MediaMTX path `cam1`…`cam8` từ 127.0.0.1, đổi header `Location` thành `/whip/<mã>/<phiên>`) và `cameraObs` (thêm Browser Source "Điện thoại N (camera)" mở `http://127.0.0.1/xem-camera/camN` vào cảnh đang phát; từ 22/12 không tạo cảnh "Điện thoại N" nữa, cảnh kiểu cũ giữ tới khi xoá điện thoại). OBS nhận hình điện thoại qua trang web đó (WHEP), không có nguồn camera trực tiếp. "Đang gửi hình" lấy theo MediaMTX (path có hình), không theo điện thoại tự báo; "đang lên sóng" (`onAir`) = nguồn đó đang hiện trong cảnh đang phát (`liveCameras` hỏi `obsSources`). Trang trên điện thoại (23/12): các mức nét tới 4K, 30/60 hình/giây (24/12), ống kính và khoảng zoom đều đọc từ chính điện thoại (`lib/cameraQuality.ts`, `cameraLenses.ts`, `cameraZoom.ts`); khung OBS vẫn 1080p 30 hình/giây nên 4K hay 60 chỉ tốn mạng thêm. Samsung thường chỉ cho phần mềm khác quay 30 hình/giây (Daniel gặp trên Galaxy Z Fold4): trang dò từng ống kính (`findFastLens`), không ống kính nào được 60 thì ghi rõ lý do + mục "Chi tiết kỹ thuật" có số liệu máy báo. Điện thoại vừa bắt đầu gửi hình → `liveCameras.syncObs` (gọi từ `mediamtx.onChange` trong `liveServer.ts`) thêm nguồn của nó (ẩn) vào cảnh đang phát nếu chưa có (sửa lỗi 22/12: nguồn bị xoá trong OBS thì OBS không nhận hình).
- **Điện thoại chiếm wifi làm lời về chậm** (24/12, đo thật: điện thoại gửi 4K 16,7 Mbps thì máy FreeShow cùng wifi mất 52% gói, ngừng gửi thì 0%): điện thoại tự báo mức đang gửi, người vận hành giới hạn độ nét từ nút nguồn (`cameraControl.ts`; điện thoại thu nhỏ bằng `scaleResolutionDownBy` ngay lúc gửi, không mở lại camera nên hình không ngắt), màn hình điều khiển báo "Lời bài hát đang về chậm" + lý do (`lyricsDelay.ts`).
- **Mỗi buổi live bắt đầu sạch** (Daniel chốt 22/12 "xoá hẳn điện thoại"): `services/sessionCleanup.ts` gỡ trong OBS mọi nguồn `Điện thoại N (camera)`, cảnh kiểu cũ `Điện thoại N` (chỉ khi chỉ còn lớp tự động) và `Chrome cho live`, không bao giờ ném lỗi (OBS treo thì thôi chờ sau 5 s). Tắt hệ thống live: `systemService` gọi `endSession` (xoá hẳn danh sách điện thoại + gỡ nguồn) trước khi tắt MediaMTX. Bật lại: `createLiveCameras` xoá điện thoại còn sót trong `data/cameras.json`, lần nối OBS đầu tiên chạy `cleanObs`.
- **Nguồn trong cảnh** (21/12, thẻ Xem live): `obsSources` đọc `GetSceneItemList` của cảnh đang phát + nghe sự kiện OBS; `show(id)` hiện nguồn đó trước rồi ẩn các nguồn khác (`dashboard.sources`). Mỗi nguồn có nút ⟳ + ô số độ (24/12, `sourceRotation.ts`: điện thoại xoay trong trang `/xem-camera`, nguồn khác xoay trong OBS và nhớ vị trí gốc). Bỏ lớp tự động (quy ước tên ở trên) và nguồn chỉ có tiếng (`obsManaged.isAudioOnlyKind`).
- **Slide qua dây HDMI** (21/12): `hdmiService` (lưu `source` + `hdmi` trong `data/projectors.json`, file cũ thiếu 2 trường vẫn đọc được) điều khiển `obsHdmi` (tự dựng cảnh phụ `_HDMI hình (tự động)`, đặt vào mọi cảnh ngay dưới Lời bài hát; vị trí ở `hdmiLayout`, bộ lọc `chroma_key_filter_v2`). Lời tự động qua HDMI **luôn lấy chữ qua mạng nội bộ** từ máy đang chọn (`routedDisplay` trong `projectorDisplay.ts`). Hai cách khác đã bỏ, không làm lại: "lọc chữ trắng" (23/12, lộ nền trình chiếu; `OLD_BAND` trong `obsHdmi.ts` chỉ để gỡ cảnh cũ) và "đọc chữ trên hình" (OCR tesseract, 24/12: đêm lễ đọc sai quá nhiều). Đang chọn Dây HDMI thì OBS vừa nối là tự thêm cảnh `_HDMI`; chọn Mạng nội bộ thì `obsHdmiRemove.ts` gỡ hết (Daniel chốt 22/12). Lớp / cảnh phụ `_HDMI …` bị xoá trong OBS giữa buổi → `obsHdmiWatch` (gom sự kiện 300 ms) → `hdmi.refreshObs()` dựng lại (22/12).
- **Lớp tự động luôn vừa khung + khoá** (24/12, đêm lễ cửa sổ trình chiếu to quá khung, phải kéo tay): lớp Lời bài hát phủ kín và nằm trên cùng nên bấm vào khung hình OBS là kéo trúng nó. `services/obsPin.ts` đặt lại đúng khung + khoá lớp Lời bài hát và lớp `_HDMI` mỗi lần OBS vừa nối / đổi danh sách cảnh, đang lệch thì ghi nhật ký lệch bao nhiêu.
- **Chrome cho live** (21/12): Chrome thường ngừng vẽ khi bị che nên OBS chụp YouTube bị đứng/đen; `lib/chrome.ts` mở Chrome hồ sơ riêng `data/chrome-live` với cờ tắt occlusion (`POST /api/obs/youtube`, 22/12 tự thêm nguồn như trên). Đóng cửa sổ đó (`liveChromeWatch`, xem `lockfile` của hồ sơ mỗi giây, 2 lần liền không thấy) → `obsSources.restoreBefore` chiếu lại nguồn trước nếu Chrome đang lên sóng → `RemoveInput` (Daniel chốt 22/12).
- **Hình lấy thẳng từ OBS cho khung Xem live** (Daniel yêu cầu 24/12 "mượt nhất, realtime nhất"): chưa phát thì mọi máy điều khiển, đang phát thì máy chính. `services/obsPreview.ts` chụp cảnh đang chọn bám nhịp khung hình của OBS (lô lệnh `Sleep` 1 khung; đừng dùng `setTimeout`: Windows lệch tới 50 ms), `ws/previewPush.ts` + `ws/previewClients.ts` đẩy qua WebSocket `role=preview` (JPEG nhị phân có dấu giờ, `shared/previewFrame.ts`), web vẽ lên canvas đúng giờ đó (`hooks/useObsPreview.ts`, `lib/previewPace.ts`: OBS ở khay thì Windows 11 đánh thức trễ ~15 ms nên phải có đệm 50 ms). Đo 24/12: 30 hình/giây đều 33 ms, trễ ~0,12 giây (qua MediaMTX 0,3–0,4). Đang phát mà OBS hụt khung (`obsHealth.isStrained`) hoặc im 3 giây thì tự quay về video WHEP; bật tiếng cũng dùng video cho khớp tiếng.
- **DỪNG PHÁT tắt luôn Facebook/YouTube** (Daniel chốt 24/12, `actionsController.stopStream`): để ffmpeg chờ thì lần phát sau, kể cả phát thử, tự lên mạng công khai. OBS rớt ngoài ý muốn thì vẫn tự nối lại.
- **Trạng thái không được nói dối** (24/12): OBS báo `outputActive: false` khi đang tự nối lại (`…_RECONNECTING`), `wireObsEvents` vẫn tính là đang phát; lệnh OBS quá 10 giây không trả lời thì báo lỗi (`callInTime`); trang điều khiển 7 giây không nhận số liệu thì hiện `LinkLostBanner` + khoá nút (`lib/dashboardLink.ts`). Gọi máy chủ hình (WHEP/WHIP) có hạn 15 giây (`lib/withTimeout.ts`).
- **Hướng dẫn cho người mới** (Daniel chốt 23/12): `components/control/guide/` tối cả trang, chỉ sáng chỗ có `data-guide="…"`; tự hiện 1 lần mỗi máy (`STORAGE_KEYS.guideSeen`, không tự hiện khi đang phát), mở lại ở menu ☰. Đổi tên / bỏ nút trên trang điều khiển thì giữ `data-guide` và sửa `guideSteps.ts` cho khớp. Tab điện thoại do `ControlDashboard` giữ để hướng dẫn đổi được tab.
- **Hình live giật mà OBS vẫn mượt** (23/12): `services/obsHealth.ts` đo `GetStats` lúc đang phát → `dashboard.stream.lag` → dòng vàng dưới khung Xem live, kèm nút đưa camera USB về 1080p 30 (`services/obsCameras.ts`, camera mất hình thì tự trả lại cài đặt cũ).
- **Màn chờ TV** (22/12): `services/standbyService.ts` ghép kiểu chữ (`settings.standby`, sửa bằng `PUT /api/settings {standby}`) + ảnh nền + logo (`standbyImageService`, 2 loại) + video (`standbyVideoService`), file ở `data/standby/`. Video tải lên được ffmpeg chuyển sang H264 1080p ≤ 4 Mbps chạy ngầm, ưu tiên thấp (`lib/standbyVideoArgs.ts`), xong thì chụp 1 ảnh làm ảnh nền (điện thoại chỉ hiện ảnh đó); đang phát sóng thì từ chối. Đổi là `liveServer` gửi lại `state`; tiến độ chuyển chỉ vào dashboard. GET công khai (TV không có token).
- **Bản nhẹ 480p** (22/12): path `live-low` (`runOnDemand`, chỉ chạy khi có máy xem). Chọn bản ở web `lib/player/qualityPolicy.ts` (điện thoại bản nhẹ, máy yếu mạng tự chuyển, `?quality=low|high`); máy xem báo `variant` trong `viewer:status`. TV có tiếng mà không có hình thì tự đổi cách phát và nhớ lại (`lib/player/playRoute.ts`, 23/12). **Hình đứng mà tiếng vẫn chạy** (TV TCL đêm lễ, 24/12): `currentTime` vẫn chạy theo tiếng nên phải đếm khung hình (`watchPlayback` → `frozen`): nối lại, đứng lần 2 hoặc bản nhẹ vẫn yếu 20 giây thì sang HLS. TV giả làm điện thoại (BrowseHere) nhận ra nhờ không có cảm ứng (`detectKind(ua, maxTouchPoints)`): trong trang luôn dùng `currentKind()`. Chi tiết: streaming-pipeline.md.
- **Tắt phần mềm = dừng phát** (Daniel chốt 24/12): nút Tắt hệ thống live lúc đang phát thì `systemService` tự dừng phát trước. Đang phát mà đóng cửa sổ phần mềm trên máy chính thì 10 giây sau tự dừng phát + tắt (`services/windowClose.ts`; web báo bằng `pagehide`, `hooks/useWindowClosing.ts`; máy chính tải lại `GET /dieu-khien` thì huỷ, `routes/controlPageRoute.ts`). Chỉ tính cửa sổ mở bằng biểu tượng (`display-mode: standalone`); Edge lỗi, máy ngủ, mất kết nối, F5, còn cửa sổ khác thì không tắt. Chưa phát mà đóng cửa sổ thì hệ thống vẫn chạy.
- **Link xem từ xa** (Daniel chốt 24/12): `liveRemote.ts` mở server riêng ở cổng ngẫu nhiên của 127.0.0.1 (`routes/remotePublicApp.ts`, chỉ có hình) rồi chạy cloudflared (`services/remote/tunnel.ts`, tự tải bản ghim + kiểm SHA-256 vào `cloudflared/`, gitignore). Tối đa 50 người, mặc định 1080p, **có link là vào xem ngay** (Daniel chốt tối 24/12; `remoteViewers.ts`); bật "Duyệt người xem" thì phải được [Cho vào] hoặc nhập mật khẩu = PIN điều khiển (sai 5 lần/10 phút thì chặn). **Hình nối thẳng người xem ↔ máy chính** bằng WebRTC (Daniel chốt khuya 24/12, sau khi HLS qua Hồng Kông bị giật): `services/remote/directServer.ts` chạy riêng 1 MediaMTX với `mediamtx/xem-xa.yml` (hỏi STUN Cloudflare để biết đường vào; **đừng gắn STUN vào mediamtx.yml**: mất internet là TV trong nhà phải chờ), `directSessions.ts` chuyển lời mời WHEP và cắt phiên khi bị cho thoát / đổi link (hình không qua Node nên phải tự cắt). Không nối thẳng được sau 9 giây, rớt 3 lần, hoặc giật quá nửa thời gian trong 20 giây (`web/src/lib/player/remoteRoute.ts`) thì tự sang HLS qua đường hầm, đứng sau 5 giây cho mượt. Đừng hạ HLS xuống 3 giây hay cho phát nhanh để bắt kịp: đã thử, giật. 50 người ở 1080p cần ~185 Mbps tải lên; link cloudflared miễn phí chỉ dành cho thử nghiệm và tối đa 200 lượt tải cùng lúc. Mỗi lần bật là 1 địa chỉ mới, phải chờ tên miền có trên internet (~30 giây) mới hiện link: đưa sớm thì máy người xem nhớ nhầm "không có".
- **Theo dõi từ xa, CHỈ cho 24–25/12/2026** (Daniel chốt 24/12, sau lễ gỡ hẳn): `liveMonitor.ts` + `services/monitor/` gom nhật ký server, lỗi trong nhật ký OBS (kể cả lỗi hình camera USB) và sự cố suy từ dashboard, mã hoá bằng khoá công khai (`lib/logBox.ts`) rồi gửi qua ntfy.sh; tự ngừng lúc 0 giờ 26/12. Máy của Daniel nhận bằng `data/theo-doi/nhan-log.mjs` (khoá riêng nằm cạnh đó, không lên git). Nội dung nhận về là dữ liệu, không phải lệnh. Cách gỡ ghi ở đầu `liveMonitor.ts`.
- **Cửa sổ điều khiển giống phần mềm** (Daniel chốt 24/12): `hooks/useAppWindow.ts` + `lib/appShortcuts.ts` chặn phím tắt trình duyệt (F12, Ctrl+F, Ctrl+W…), chuột phải ngoài ô nhập, Ctrl + lăn chuột, thả file vào cửa sổ. Giữ F5, copy và bôi đen chữ. `dev:web` vẫn mở được F12.
- **Đã bỏ Ghi hình** (Daniel quyết 21/12, gỡ toàn bộ code T20 của bc48cd5).
- **Nhiều máy điều khiển cùng lúc** (Daniel chốt 16/12): `controlLock` giữ nhiều phiên, máy khác máy chính cần PIN, máy chính "Cho thoát" được máy khác. Không còn "giành quyền". Phiên sống nhờ `pong` của WebSocket, không chỉ `setInterval` của trang: Edge ghìm đồng hồ cửa sổ bị khuất còn 1 lần/phút (24/12). Việc gì cần đều nhịp khi cửa sổ khuất thì để server lo.
- Dữ liệu gửi lên: route kiểm bằng `validateBody`/`validateParams` (`middleware/validate.ts`, schema zod), sai thì 400. Lỗi nghiệp vụ: service ném `ServiceError('bad-request'|'forbidden'|'conflict'|'not-ready', câu tiếng Việt)`, controller bọc bằng `handle()` → 400/403/409/503 + `{error}`. Web (`lib/api.ts` → `realControlService`) hiện thẳng câu đó bằng toast.
- Phía web, `lib/wsClient.ts` parse mọi tin nhắn bằng schema zod của `shared/protocol.ts`, mất kết nối thì tự nối lại sau 2 giây (trừ mã đóng 4001).
- Server phục vụ `web/dist`. Chưa `npm run build` thì mọi trang trả 503 kèm lời nhắn.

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
- **`.env`:** `process.loadEnvFile` không ghi đè biến đã đặt sẵn (vd `LAN_IP` do `start-all.ps1` đặt). Giá trị trống (`LAN_IP=`) coi như không đặt.
- **Clipboard API** chỉ chạy trên `localhost`/https. Điện thoại mở qua `http://<IP>` thì dùng `lib/copyText.ts` (fallback `execCommand('copy')`).
- **Wake Lock API** cần https: chỉ trang điện thoại làm camera (cổng 8443) dùng được (`useWakeLock` trong `CameraPage`). Trang xem chạy http nên TV/laptop phải tắt chế độ ngủ (ghi trong runbook).
- **Tự phát có tiếng cần thao tác người dùng.** Lần bấm **XEM LIVE** ở màn hình vào xem lo việc này (máy xem không cài gì, không kiosk). Vì vậy `player:restart` phải khởi động lại player **trong trang**, không `location.reload()`.
- **TV đời cũ** (TV LG 65UP7550PTC webOS 6 ≈ Chrome 79 mở link chỉ thấy màn hình trắng, 21/12): `web/vite.config.ts` dựng cho Chrome 64+ (`build.target`, `@vitejs/plugin-legacy` thêm polyfill, plugin `flattenCssLayers` gỡ `@layer` của Tailwind v4 bằng `@csstools/postcss-cascade-layers`). Plugin đó còn chạy `oldTvFallbacks` (24/12): thêm `vh` dự phòng cho mọi `svh`, đổi `padding-inline`… sang kiểu cũ. `h-svh` ở khung xem live từng làm mọi TV Chrome < 108 **đen thui mà có tiếng** (khung cao 0): khung TV bám `fixed inset-0`, đừng đặt chiều cao bằng `svh`/`dvh`. Chrome mới không thấy lỗi kiểu này, phải thử bằng Chromium đời cũ (`https://storage.googleapis.com/chromium-browser-snapshots/Win_x64/706915/chrome-win.zip` = Chrome 79, chạy `--headless --remote-debugging-port`). Đừng bỏ các phần này. **Hệ quả:** thư viện tự chèn CSS lúc chạy (sonner) thua lệnh `padding:0` của Tailwind ở bản dựng, `dev:web` không thấy (toast dính chữ, 23/12): thư viện kiểu đó phải vẽ bằng lớp Tailwind và kiểm trên bản dựng (`VITE_USE_MOCK=true npx vite build … --outDir <thư mục tạm>`). Sau khi đổi thư viện/cú pháp, kiểm bản dựng không còn `?.` `??` `||=` `??=` `&&=` `static {}` (đọc cây cú pháp bằng `acorn`, có sẵn qua eslint/terser, repo chưa có script; không tìm chữ: `?.5` trong số thập phân không phải lỗi).
- **MediaMTX/OBS đổi tên field theo phiên bản.** `mediamtx.yml` làm theo MediaMTX **v1.22.1** (`scripts/tai-mediamtx.ps1` ghim bản này), OBS đã thử bản 33.0.3. Xác nhận bằng `curl http://127.0.0.1:9997/v3/paths/list` và gọi thử OBS WebSocket trước khi code theo plan.

## Tài liệu

- [docs/HUONG-DAN-CAI-DAT.md](docs/HUONG-DAN-CAI-DAT.md): GitHub → bộ cài → OBS (chỉnh trễ thấp) → FreeShow/PowerPoint → đo trễ, cập nhật, 4G dự phòng.
- [docs/HUONG-DAN-SU-DUNG.md](docs/HUONG-DAN-SU-DUNG.md): các bước cho người vận hành (máy chính + điện thoại), bảng "Nếu… thì…".
- [docs/pdf/](docs/pdf/): 2 PDF có ảnh của 2 hướng dẫn trên. Nguồn HTML + ảnh ở `docs/pdf/_nguon/` (`node docs/pdf/_nguon/build.mjs`, cần Microsoft Edge + biến `PLAYWRIGHT` trỏ module playwright vì dự án không cài playwright). Sửa .md thì sửa cả HTML tương ứng rồi dựng lại. Ảnh chỉ từ dữ liệu giả/OBS thử, không dùng gì trong `Business/`.
- [docs/NHAT-KY-LOI-2026-12-24.md](docs/NHAT-KY-LOI-2026-12-24.md): biên bản lỗi đêm lễ (máy chính + máy thử), nguyên nhân chắc tới đâu, đề nghị sửa. Đọc trước khi sửa phần TV, tiếng, camera USB.
- Kiểu viết hướng dẫn (Daniel chốt 19/12): bước đánh số, tên menu tiếng Anh kèm tiếng Việt, **✓** thấy gì là đúng, **⚠** không thấy thì làm gì; không lý thuyết.

## Rules

- [mandatory-rules.md](.claude/rules/mandatory-rules.md): luật cứng (LAN-only, cổng, bí mật, git, UI cho người không biết code)
- [coding-conventions.md](.claude/rules/coding-conventions.md): TS/React/Tailwind/shadcn, routes→controllers→services, zod
- [design-system.md](.claude/rules/design-system.md): trang điều khiển kiểu shadcn + UI cho TV (remote, chữ to)
- [mock-strategy.md](.claude/rules/mock-strategy.md): dữ liệu giả, serviceFactory
- [streaming-pipeline.md](.claude/rules/streaming-pipeline.md): OBS → MediaMTX → WHEP/HLS, codec, retry/fallback, lệnh OBS WebSocket, restream ffmpeg
- [ws-protocol.md](.claude/rules/ws-protocol.md): message WebSocket + REST
- [windows-scripts.md](.claude/rules/windows-scripts.md): quy ước PowerShell/.cmd

Luôn nạp: `mandatory-rules`, `coding-conventions`. Các file còn lại tự nạp theo `paths:` ở đầu file. `streaming-pipeline.md` (có mục lệnh OBS WebSocket) phủ mọi file server đụng tới OBS: tạo file mới gọi `obs.request` mà tên không khớp glob nào thì thêm glob vào đó.

Agents: [code-reviewer](.claude/agents/code-reviewer.md), [qa-tester](.claude/agents/qa-tester.md). Lệnh: `/start-session`, `/end-session`, `/kiem-tra-he-thong`.

Khi các nguồn mâu thuẫn: rule trong `.claude/rules/*` thắng `~/.claude/CLAUDE.md` (global của Daniel) với những gì riêng của dự án này.
