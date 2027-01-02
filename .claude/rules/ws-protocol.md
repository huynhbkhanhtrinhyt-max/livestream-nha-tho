---
paths:
  - "shared/**"
  - "server/src/ws/**"
  - "server/src/routes/**"
  - "web/src/services/**"
  - "web/src/lib/wsClient.ts"
---
# Giao thức WebSocket + REST

**Nguồn sự thật là `shared/protocol.ts`** (zod schema + type, dùng chung cho server và web). Bảng dưới là bản tóm tắt; có khác biệt thì sửa code theo `protocol.ts` rồi cập nhật bảng này.

## WebSocket `ws://<host>/ws`
- Query `?role=viewer` (TV/laptop xem), `?role=control&token=<token>` (trang điều khiển), `?role=overlay` (trang `/loi-bai-hat` và `/xem-camera/<đường>` trong OBS: chỉ nhận `lyrics` và `cameras {rotations: {cam1: 90…}}`, không tính là thiết bị xem) hoặc `?role=studio&token=<token>` (bảng âm thanh của nút loa đang mở, 22/12; trước đó là tab Phòng phát: chỉ nhận `studio:levels`, không nhận dashboard; token sai → 4001) hoặc `?role=preview&token=<token>` (24/12, hình lấy thẳng từ OBS cho khung Xem live: chỉ nhận tin **nhị phân**, xem dưới).
- Mọi message là JSON `{type, ...}`. Bên nhận **parse bằng zod**; message sai thì bỏ qua (log 1 dòng), không làm sập kết nối.
- Client tự nối lại sau 2s khi mất kết nối (`web/src/lib/wsClient.ts`). Mỗi lần nối (kể cả nối lại), viewer gửi `viewer:hello` rồi `viewer:status` gần nhất (`realViewerService`).
- Control gửi sai token thì server `close(4001)`; client nhận 4001 thì về màn hình khoá/đăng nhập, **không** tự nối lại. `role` lạ → `close(4000)`. Máy bị thoát (máy chính cho thoát / hết hạn / tắt hệ thống): server gửi `control:revoked` rồi `close(4001)` (`hub.revokeControl`).
- Server ping mỗi 15s; máy không trả lời 2 lần liền (TV mất wifi, tắt nguồn) bị ngắt, nên "Thiết bị xem live" luôn đúng. Tin nhắn tối đa 16 KB.
- Danh sách thiết bị theo **từng kết nối WS** (`presenceService`), không theo `tvId`: 2 máy trùng tên vẫn là 2 dòng.
- Server code: `server/src/ws/hub.ts` (+ `hub.test.ts` chạy WebSocket thật trên cổng tạm).

| Chiều | `type` | Nội dung |
|---|---|---|
| Viewer → Server | `viewer:hello` | `{tvId, tvName, device: DeviceInfo}` |
| Viewer → Server | `viewer:status` | `{playback: 'webrtc'\|'hls'\|'none', state: 'idle'\|'connecting'\|'playing'\|'offline'\|'error'\|'unsupported', quality?: 'good'\|'weak'\|null, variant?: 'high'\|'low'}` (`quality` máy tự chấm, `lib/player/viewerQuality.ts`; `variant` = bản đầy đủ / bản nhẹ 480p `live-low`, 22/12, thiếu = `high`). Thêm `delayMs?: number\|null` (25/12): đang chậm hơn máy chính bao nhiêu ms (trang mở từ bản trước còn gửi `behind` bằng giây) |
| Control → Server | `control:ping` | `{}`, mỗi 10s (giữ khoá điều khiển; cửa sổ bị khuất thì nhờ `pong`) |
| Server → Viewer | `state` | `{streamOnline, standbyText, standbyImage?, standby?: StandbyView, ticker: Ticker\|null}`, gửi **ngay khi kết nối** và khi sửa màn chờ. `StandbyView = {look, image, video, logo, countdownTo, serverNow}` (`shared/standby.ts`; địa chỉ file có `?v=`, null = mặc định; đếm ngược theo giờ máy chính). `standbyText`/`standbyImage` chỉ để TV còn mở trang bản cũ đọc được |
| Server → Viewer | `stream:status` | `{online}` |
| Server → Viewer | `ticker:show` | `{ticker: Ticker}` |
| Server → Viewer | `ticker:hide` | `{}` |
| Server → Viewer | `player:restart` | `{}`, khởi động lại player trong trang |
| Server → Viewer | `player:live` | `{}`, chỉ gửi cho 1 máy (`hub.sendViewer`, 25/12): nhảy về hiện tại; cách phát không nhảy được (WebRTC) thì nối lại |
| Server → Control | `dashboard` | `{dashboard: Dashboard}` (xem dưới); gửi khi có thay đổi + mỗi 2s |
| Server → Control | `control:revoked` | `{reason: 'kicked'\|'expired'\|'shutdown'}` |
| Server → Overlay | `lyrics` | `{display: OverlayDisplay\|null}`, gửi ngay khi kết nối và mỗi khi đổi |
| Server → Studio | `studio:levels` | `{levels: {name, peakDb, levelDb}[]}`, ~8 lần/giây (chỉ khi có bảng âm thanh mở + OBS đã nối). `studio:thumbs` (ảnh nhỏ cảnh) đã bỏ cùng tab Phòng phát 22/12 |
| Server → Preview | (nhị phân) | 1 hình: 8 byte giờ (float64, ms) + JPEG rộng 960 (`shared/previewFrame.ts`). Máy chính 30 hình/giây, máy khác 15; cảnh đứng yên thì 1 hình/giây; mạng chậm thì bỏ hình (`ws/previewClients.ts`). Đóng `4002` = đang phát mà OBS hụt hình, trang xem qua máy chủ hình, không xin lại tới hết buổi phát |

`Dashboard = {lanUrl, internet: 'ok'|'slow'|'down'|'unknown', obs: ObsState, stream: {mediamtxUp, online, bitrateKbps, readers, weak, lag?: StreamLag|null}, viewers: TvPresence[], viewersLost: {tvId, tvName, lostAt}[], restream: {facebook: RestreamStatus, youtube: RestreamStatus}, ticker: Ticker|null, tickerPresets: {id, text}[], standby: {look, image, video, logo, job: {state: 'idle'|'converting'|'error', percent, error}}, controllers: Controller[], lyrics: LyricsState, studio: StudioState, sources: ObsSources, media: MediaView[]}`

- `Controller = {id, deviceName, isMainPc, since}` (mã công khai, **không có token**).
- `LyricsState = {activeId: string|null, projectors: ProjectorView[], display: OverlayDisplay|null, inObs: boolean|null, scanning: boolean, source: 'network'|'hdmi'|'local', hdmi: HdmiState, local: LocalState}` (thiết bị trình chiếu, 18/12; nhận slide qua HDMI 21/12). `HdmiState = {settings: {inputName: string|null, mode, corner, size}, inputs: {name, kind}[], problem: string|null}` (`shared/hdmi.ts`; `inputs` = nguồn OBS có hình, bỏ lớp tự động).
- `LocalState.slideStyle = {choice: 'auto'|'full'|'light', now: 'full'|'light', today}`, `LocalState.asPicture` (1/1/2027, 2 kiểu chiếu PowerPoint; chọn bằng `PUT /api/settings {slideStyle}`); `SlideDeck.shows[].kind?: 'game'|'effects'`.
- `Dashboard.votes = {current: Election | null, elections: [{id, title}], canUndo, canRedo, showing}` (2/1/2027, Bầu cử, `shared/vote.ts`). Lên hình: `OverlayDisplay` kind `show` có `slide.vote = VoteBoard`.
- `LocalState.freeshowPrep = {shows, media, audio}` (31/12), mỗi mục `{percent, done, total}` hoặc `null` = xong. `POST /api/backdrop/ready?key=…` `{show}`: trang `/nen-may-chieu` vẽ xong bài hát (mã bí mật + chỉ máy chính, như `/api/backdrop`).
- `LocalState = {settings: {screenId: string|null, mode, corner, size}, screens: {id, name, primary}[], screenId: string|null, deviceId: string|null, openApps: ProjectorApp[], front: ProjectorApp|null, playing: string|null (đường dẫn bài PowerPoint đang chiếu), folderStamp: string (đổi = thư mục có file mới / vừa sửa), music: {id, name, paused}|null, deckPrep: {percent, done, total, pending: string[] (showId các bài chưa mở sẵn), paused}|null (null = xong hết, 30/12), problem: string|null, freeshowFix: boolean, freeshowApi: 'on'|'starting'|'off', offScreen: boolean}` (`shared/localSlides.ts`, 25/12, kiểu "Máy này"; `front` = phần mềm có cửa sổ chiếu nằm trên cùng, `freeshowFix` = hiện nút [Chỉnh giúp FreeShow] (máy 1 màn hình mà FreeShow không chịu chiếu, hoặc `freeshowApi` = `off`), `freeshowApi` theo cổng 5506 thật (`starting` = đã bật, chờ FreeShow mở xong tối đa 30 giây), `offScreen` = FreeShow đang chiếu ngoài màn hình, 26/12): `screenId` = màn hình đang dùng làm máy chiếu; `deviceId` = dòng trong `projectors` đang chiếu trên máy chính (`ppt:Máy chính` / `freeshow:127.0.0.1`): cái có cửa sổ trình chiếu nằm trên cùng ở màn hình đó (`localSlides.front`).
- `ObsSource` (trong `sources.items`) có thêm `zoom` 100–400 (25/12).
- `ProjectorView = {id ('ppt:<tên máy>' | 'freeshow:<IP>'), name, app: 'powerpoint'|'freeshow', online, problem: string|null, settings: {mode: 'off'|'lyrics'|'window'|'full', corner: 'top-left'|'top-right'|'bottom-left'|'bottom-right', size: 'small'|'medium'|'large'}, slide: {text, index, total, kind: 'empty'|'title'|'lyrics'|'home'|'other', showName, hasImage}|null, showing?: boolean}` (`showing` = FreeShow đang chiếu gì đó, kể cả chỉ hình / video nền không có slide, 25/12). Mỗi máy nhớ `settings` riêng (`data/projectors.json`).
- `OverlayDisplay = {kind:'lyrics', lines: string[]}` (tối đa 2 dòng) `| {kind:'title', title, subtitle|null}` `| {kind:'slide', size:'window'|'full', corner, scale, version}` (ảnh ở `/api/slide-image.jpg?v=<version>`) `| {kind:'show', size, corner, scale, key, slide: ShowSlide}` (slide FreeShow phần mềm tự vẽ, `shared/showSlide.ts`) `| {kind:'photo', size, corner, scale, url}` (ảnh slide PowerPoint, chỉ khi chưa mở OBS) (2 kiểu sau: 29/12, kiểu Máy này). Xếp dòng: `layoutLyrics` (`shared/lyrics.ts`); phân loại slide + tách tựa đề: `classifySlide`, `parseTitle` (`shared/slideKind.ts`).
- `StudioState = {audio: {name, volumeDb, muted}[], cameras: CameraView[]}` (bàn âm thanh + điện thoại làm camera, `shared/studio.ts`): nguồn tiếng = input OBS trả lời được `GetInputVolume`, bỏ lớp trình chiếu và tên bắt đầu bằng `_`.
- `MediaView = {id, name, kind: 'image'|'video', loop, bytes, seconds: number|null, play: {state: 'playing'|'paused'|'ended', leftMs, totalMs}|null, url}` (`shared/media.ts`, 26/12): ảnh / video đã thêm; `name` = tên nguồn trong OBS. Không có trong `sources.items` thì nằm ở mục Đã dùng. `play` khác null = đang chiếu.
- `mediaStage = {prepared: id[], chosen: id|null}` (29/12): lúc chưa mở OBS, file đã để sẵn (OBS mở xong tự vào cảnh) + file đang chọn làm hình nền. Khi đó `play` của file đang chọn do đồng hồ `mediaClock` tính, `studio.audio` là tiếng của video đã để sẵn. `url` của `MediaView` có mã bí mật đổi mỗi lần bật server. `autoOpenObs`: công tắc "Tự mở OBS". `obs.autoStart`: đang chờ OBS mở để tự phát.
- `lyrics.local.ownShow` (29/12): `true` = FreeShow đang tắt, bài hát do phần mềm tự chiếu (`projectors` có thêm máy `freeshow:tu-chieu` lúc đang chiếu). `folderStamp`, `showsStamp`: đổi khi file PowerPoint / bài hát FreeShow đổi. `MediaView.lightening`: đang làm bản nhẹ của video nặng tới bao nhiêu phần trăm.
- `StageView = {picture: BackdropView|null, pictureOn, display: OverlayDisplay|null}` (`shared/projectorStage.ts`): hình cho cửa sổ máy chiếu của phần mềm.
- `remoteView: RemoteView` (`shared/remoteView.ts`, 24/12) = `{state: 'off'|'preparing'|'on'|'error', note, link, resolution, approval, viewers: {id, name, device, since, withPassword, quality, route: 'direct'|'relay'|null}[], waiting[]}`: link xem từ xa trong thẻ FB/YT. `approval` = đang bật duyệt (mặc định `false`: có link là vào xem ngay).
- `lyricsDelay: LyricsDelay|null` (`shared/lyricsDelay.ts`, 24/12) = lời từ FreeShow đang về chậm: `{state: 'slow'|'unstable'|'lost', machine, cause: 'camera'|'wifi'|'main-pc', camera: {id, name, quality, reduceTo}|null}`. Đo bằng 2 câu hỏi sẵn có `REQUEST_PROGRESS` + `LAYOUTS` (`freeshow/freeshowLag.ts`: chậm > 1,5 giây 2 lần trong 15 giây, im 3 giây, hoặc rớt 2 lần trong 40 giây), lý do ghép ở `services/lyricsDelay.ts`.
- `ObsSources = {scene: string|null, items: {id (sceneItemId), name, kind: 'camera'|'window'|'screen'|'browser'|'image'|'media'|'scene'|'other', visible, rotation}[]}` (`shared/obsSources.ts`, 21/12): nguồn của cảnh đang phát, trên → dưới như OBS, bỏ lớp tự động ("Lời bài hát (tự động)", tên bắt đầu `_`) và nguồn chỉ có tiếng. Ghi hình (`RecordState`) đã bỏ 21/12.
- Cài đặt, câu có sẵn, phiên điều khiển: `shared/settings.ts`; trình chiếu: `shared/lyrics.ts` + `shared/slideKind.ts` (protocol.ts xuất lại cả ba).

Từ 16/12 mọi trường đều là dữ liệu thật (`server/src/liveServer.ts` nối các service vào `dashboardService`). `internet` = `'unknown'` cho tới lần kiểm tra đầu tiên.

### Kiểu dữ liệu
- `ObsState = {status: 'off'|'starting'|'ready'|'error', problem: string|null, streaming, startedAt: number|null, scenes: string[], currentScene: string|null, autoStart, installed: boolean, hung: boolean}` (`installed`, `hung` từ 1/1/2027, `shared/obsState.ts`). `problem` là lý do bằng lời đời thường khi `status = 'error'`. `scenes` đã bỏ cảnh tên bắt đầu bằng `_`.
- `stream.mediamtxUp`: API MediaMTX trả lời được (thành `false` sau 2 lần hỏi lỗi liên tiếp). `stream.online`: path `live` đang có hình.
- `Ticker = {id, text (1..200 ký tự), repeat (1..5), startedAt}`.
- `RestreamStatus = {configured, state: 'stopped'|'starting'|'running'|'retrying'|'error', since: number|null, lastError: string|null}`. `lastError` đã che stream key.
- `DeviceInfo = {kind, label, webrtc, hlsNative, mse, ua (≤300 ký tự), screen}`. `kind` ∈ `samsung-tizen | lg-webos | fire-tv | android-tv | smart-tv | mobile | desktop`.
- `TvPresence = {connId?, delayMs?, tvName, device: DeviceInfo, playback, state, quality: 'good'|'weak'|null, variant?: 'high'|'low', connectedAt}` (`variant` = bản đang xem; "Thiết bị xem live" ghi "· Bản nhẹ"). "Thiết bị xem live" trên UI chỉ lọc `state === 'playing'`.
- `viewersLost`: máy đang `playing` thì rớt WS, giữ `VIEWER_LOST_KEEP_MS` (60 giây), máy cùng `tvId` vào lại thì bỏ (`presenceService.lost()`).
- `stream.lag` (`shared/streamHealth.ts`, 23/12) `= {cause: 'encoder'|'render', droppedPercent, heavyCameras: {name, detail}[], obsFps}`: OBS bỏ ≥ 5% khung hình liên tục 6 giây khi đang phát (`services/obsHealth.ts`, hỏi `GetStats` mỗi 2 giây); mượt 10 giây thì về null.
- `stream.weak`: phiên OBS gửi vào path `live` mất > 2% gói hoặc đứng hình (`publishQuality.ts`, hết sau 3 lần hỏi tốt).
- Thời gian là số mili-giây (`Date.now()`).

## REST `/api/*`
Body được validate bằng zod **ở route**. Lỗi luôn là `{error: '<câu tiếng Việt>'}` (`apiErrorSchema`). Có `Bearer` nghĩa là cần header `Authorization: Bearer <token>` của khoá điều khiển (`requireControl`). "Máy chính" nghĩa là `isLocalRequest` đúng (loopback hoặc trùng IPv4 của máy).

| Method + path | Quyền | Kết quả |
|---|---|---|
| `GET /api/status` | công khai | `{streamOnline, standbyText, version?, obsProblem?}`; `start-all.ps1` gọi để chờ server sẵn sàng; `obsProblem` = OBS mở mà không điều khiển được (biểu tượng thấy thì khởi động lại, 24/12) |
| `POST /api/control/login` `{pin?, deviceName}` | công khai; 5 lần sai/phút/IP; **máy chính không cần PIN** | 200 `{token, id, isMainPc}` · 401 `{error, code: 'pin-required'\|'wrong-pin'}` · 429 |
| `GET /api/control/session` | Bearer | 200 `{id, deviceName, isMainPc}` (vào lại phiên khi tải lại trang) · 403 |
| `POST /api/control/sessions/:id/kick` | Bearer + chỉ máy chính | 204 (máy kia nhận `control:revoked` `kicked`) · 400 nếu tự cho thoát chính mình |
| `POST /api/control/logout` | Bearer | 204 |
| `POST /api/obs/stream/start` · `POST /api/obs/stream/stop` | Bearer | 200 `ObsState` · 409 OBS không phát / không dừng được · 503 OBS chưa kết nối hoặc không trả lời quá 10 giây. `stop` tắt luôn Facebook/YouTube (Daniel chốt 24/12) |
| `POST /api/obs/scene` `{sceneName}` | Bearer | 200 `ObsState` · 503 |
| `POST /api/obs/launch` | Bearer | 200 `ObsState` · 503 máy chưa cài OBS |
| `POST /api/obs/restart` | Bearer | 200 `ObsState`: tắt hẳn OBS đang treo rồi mở lại (1/1/2027) · 409 đang phát |
| `POST /api/votes/action` | Bearer | 204: `{do: 'create'|'open'|'delete'|'edit'|'add'|'rename'|'remove'|'vote'|'finish'|'undo'|'redo', …}` (`voteActionSchema`) · 409 kèm câu tiếng Việt |
| `PUT /api/votes/show` | Bearer | `{on}` → 204: đưa bảng bầu cử lên máy chiếu + live / hạ xuống · 409 chưa có cuộc bầu, hoặc không ở kiểu "Máy này" |
| `GET /api/votes/:id/excel` | Bearer | file .xlsx kết quả |
| `GET /api/power` | Bearer | 200 `PowerDetail` `{gpu: number\|null, apps: {name, cpu, ramMb}[]}` (`shared/power.ts`); mức chung ở `dashboard.power` `{level: 'ok'\|'busy'\|'heavy', cpu, ramUsedGb, ramGb}` · 503 chưa đo được |
| `POST /api/obs/stream/open-and-start` | Bearer | 200 `{started}`: mở OBS, chờ nối được + dựng xong nguồn rồi phát (`obsAutoStart`, 29/12); giữ kết nối tới khi xong, tối đa 90 giây; `started: false` = có người bấm Huỷ · 409 đang mở rồi · 503 không mở được |
| `DELETE /api/obs/stream/open-and-start` | Bearer | 204: Huỷ, OBS vẫn mở mà không phát |
| `POST /api/ticker` `{text, repeat}` | Bearer | 200 `Ticker` (text trim 1..200, repeat 1..5, mặc định 2) |
| `DELETE /api/ticker` | Bearer | 204 |
| `POST /api/restream/:target/start` · `.../stop` (`target` = `facebook`\|`youtube`) | Bearer | 200 `RestreamStatus` · 409 chưa phát · 400 chưa cấu hình |
| `POST /api/tvs/restart` | Bearer | 204, phát `player:restart` tới mọi viewer |
| `POST /api/tvs/:id/live` (`id` = `TvPresence.connId`) | Bearer | 200 `{sent: 1, kept: 0}`, chỉ máy đó nhận `player:live` · 409 máy vừa rời |
| `POST /api/tvs/live` | Bearer | 200 `{sent, kept}`: mọi máy đang trễ từ 1 giây (hoặc chưa đo được) nhận `player:live`, `kept` = máy đang sát hiện tại nên để yên (`services/goLive.ts`, 25/12) · 409 chưa ai xem |
| `POST /api/system/shutdown` | Bearer + chỉ máy chính | 202 (dừng FB/YT → xoá hẳn điện thoại làm camera + gỡ nguồn "Điện thoại N (camera)" / cảnh kiểu cũ / "Chrome cho live" trong OBS (`services/sessionCleanup.ts`, Daniel chốt 22/12; OBS treo thì thôi chờ sau 5 s) → MediaMTX → server). Đang phát thì tự dừng phát trước (Daniel chốt 24/12; OBS không trả lời thì chờ tối đa 12 s) |
| `POST /api/system/window-closing` | Bearer + chỉ máy chính | 202. Cửa sổ phần mềm đang đóng (bấm X, F5): đang phát mà 10 giây sau không còn trang điều khiển nào trên máy chính thì tự dừng phát + tắt hệ thống (`services/windowClose.ts`) |
| `GET /api/update` | Bearer | `UpdateInfo` (`currentVersion`, `newChanges` null = không hỏi được GitHub / không phải nhánh main, `message`) |
| `POST /api/update` | Bearer + chỉ máy chính | 202 (mở cửa sổ `cap-nhat.ps1 -TuWeb`) · 409 đang phát / đã mới nhất / đang cập nhật · 503 không hỏi được GitHub |
| `POST /api/devices/report` | công khai, 20 lần/phút/IP | 204, ghi `data/device-reports.json` (giữ ≤ 200 bản) + log 1 dòng |
| `GET /api/settings` · `PUT /api/settings` (chỉ phần đổi) | Bearer | `SettingsView` (`transition: 'fade'\|'cut'` = kiểu chuyển khi đổi cảnh + đổi nguồn, mặc định `fade`; stream key chỉ 4 ký tự cuối `keyHint`; `obsPassword` = nguồn `'web'\|'env'\|'obs'\|'none'`; `lightVideos` = tự giảm video nặng, `machine: {card, threads, ramGb, videoHeight: 720\|1080}\|null` chỉ đọc, 31/12) |
| `POST /api/ticker-presets` `{text}` · `DELETE /api/ticker-presets/:id` | Bearer | 200 danh sách câu (tối đa 10, trùng → 409) |
| `POST /api/lyrics/slide` `{text, index, total, graphic, main?}` (`main` = dòng có cỡ chữ to hẳn, thường là tên bài, 25/12) | Bearer (laptop PowerPoint) | 200 `LyricsSenderStatus {use: 'none'|'off'|'lyrics'|'window'|'full'|'hdmi', showing}`: người vận hành đang lấy gì từ laptop này (24/12, cửa sổ trên laptop hiện theo; `projectors/senderStatus.ts`) |
| `POST /api/lyrics/slide-image?index=N` (`image/jpeg`, ≤ 5 MB) | Bearer (laptop PowerPoint) | 204 · 400 không phải JPEG |
| `PUT /api/lyrics/active` `{id\|null}` | Bearer | 200 `LyricsState` (chọn máy lên hình) · 400 máy không có |
| `PUT /api/lyrics/projectors/:id` `{mode?, corner?, size?}` | Bearer | 200 `LyricsState` |
| `DELETE /api/lyrics/projectors/:id` | Bearer | 200 `LyricsState` · 409 máy đang nối |
| `POST /api/lyrics/scan` | Bearer | 200 `{found}`: tìm máy FreeShow trong LAN ngay (bình thường tự tìm mỗi 60 giây): dải /24 của mọi card mạng máy chính + máy trong bảng ARP |
| `POST /api/lyrics/obs` | Bearer | 200 `{added}`: thêm Browser Source "Lời bài hát (tự động)" vào mọi cảnh OBS |
| `PUT /api/studio/audio/:name` `{volumeDb? (-60..6), muted?}` | Bearer | 200 `StudioState` · 400 nguồn không có |
| `POST /api/cameras` | Bearer | 201 `{camera: CameraView}`: thêm điện thoại làm camera (tối đa 8); thêm nguồn "Điện thoại N (camera)" **đang ẩn** vào cảnh đang phát (Daniel chốt 22/12, không tạo cảnh riêng) · 409 đủ 8 |
| `DELETE /api/cameras/:id` (`dt1`..`dt8`) | Bearer | 204, xoá nguồn của nó (mọi cảnh) + cảnh "Điện thoại N" kiểu cũ nếu có · 409 đang lên sóng (nguồn đang hiện trong cảnh đang phát, hoặc cảnh kiểu cũ đang phát) |
| `PUT /api/cameras/:id/quality` `{max: '720'|'1080'|'1440'|'2160'|null}` | Bearer | 200 `{camera: CameraView}`: mức nét tối đa của điện thoại (null = bỏ giới hạn, 24/12); điện thoại tự thu nhỏ trong ~1 giây, không ngắt hình |
| `PUT /api/obs/sources/:id/rotation` `{rotation: 0–359}` | Bearer | 200 `ObsSources`: xoay 1 nguồn (24/12). Điện thoại làm camera: trang `/xem-camera` tự xoay; nguồn khác: `SetSceneItemTransform`, nhớ vị trí gốc ở `data/source-rotation.json` để 0° là như cũ (`services/sourceRotation.ts`) · 409 nguồn chưa có hình |
| `PUT /api/obs/sources/:id/zoom` `{zoom: 100–400}` hoặc `{look: 'left'\|'right'\|'up'\|'down'}` | Bearer | 200 `ObsSources`: zoom gần / xa ngay trên sóng, dời chỗ nhìn (25/12, `sourceZoom.ts`) |
| `PUT /api/obs/camera-window` `{on?, corner?, size?}` | Bearer | 200 `CameraWindow` (`dashboard.cameraWindow` = `{available, on, corner, size}`): cửa sổ nhỏ của nguồn đang chiếu khi slide toàn màn hình (30/12) · 409 slide chưa toàn màn hình / chưa có hình nào đang chiếu / OBS từ chối · 503 OBS chưa sẵn sàng |
| `POST /api/obs/sources/:id/show` | Bearer | 200 `ObsSources` (chỉ chiếu nguồn `id` trong cảnh đang phát: hiện nó trước rồi ẩn nguồn khác) · 400 không có nguồn · 503 OBS chưa sẵn sàng |
| `POST /api/obs/youtube` | Bearer | 200 `{source: 'added'\|'existing'\|'no-obs', scene}`: mở Chrome hồ sơ riêng `data/chrome-live` trên máy chính (tắt chế độ ngừng vẽ khi bị che) + thêm nguồn "Chrome cho live" (Window Capture WGC, **đang ẩn**, co vừa khung) vào cảnh đang phát, chờ tối đa 12 s cửa sổ Chrome mới rồi trỏ nguồn vào (`services/liveChrome.ts`, 22/12) · 409 máy chưa cài Chrome |
| `POST /api/media?name=<tên file>&show=0\|1` (thân là file, ≤ 2 GB, đọc thẳng ra đĩa) | Bearer | 201 `MediaAdded = {item: MediaItem, scene: string\|null, shown: boolean}`: chép vào `data/media` + thêm nguồn vào cảnh đang phát (`scene` null = OBS chưa sẵn sàng), chiếu luôn nếu chưa phát sóng (`shown`); đang phát hoặc `show=0` thì để ẩn · 400 không đọc được / quá lớn · 409 ổ đĩa đầy, quá 40 file (26/12) |
| `POST` · `DELETE /api/media/:id/scene` | Bearer | 200 `MediaAdded` thêm lại vào cảnh đang phát, chiếu luôn nếu chưa phát sóng · 204 gỡ khỏi OBS, file còn giữ, đang chiếu thì chiếu lại nguồn trước · 409 đang phát mà cảnh không còn nguồn nào khác |
| `POST /api/media/:id/show` | Bearer | 204: nút [Chiếu ngay] sau khi thêm lúc đang phát (26/12) |
| `PUT /api/media/:id` `{loop}` · `DELETE /api/media/:id` | Bearer | 204 bật / tắt lặp · xoá hẳn file đã chép, mục Đã dùng không hiện nữa (409 như trên) |
| `POST /api/media/:id/action` `{action: 'play'\|'pause'\|'restart'}` | Bearer | 204 · 409 video chưa chiếu |
| `POST /api/media/:id/seek` `{atMs}` | Bearer | 204 kéo thanh thời gian · 409 video chưa chiếu |
| `GET /api/media-file/:id?key=…` | mã trong link | File ảnh / video cho khung Xem live lúc chưa mở OBS và máy chiếu, trả được từng đoạn; mã sai → 404 |
| `GET /api/backdrop?key=…` · `POST /api/backdrop/broken?key=…` `{url}` | máy chính + mã | Cho trang `/nen-may-chieu`: `text/event-stream`, mỗi lần đổi gửi `StageView` · báo máy này không mở được file |
| `GET /api/slide-photo/:id/:index?key=…` · `GET /api/slide-file/:id?key=…` | mã trong link | Ảnh slide PowerPoint · ảnh / video nền trong bài FreeShow, trả được từng đoạn. `id` là mã ngắn của file server vừa đưa ra; mã sai → 404 (29/12) |
| `GET /api/freeshow-font/:name` | công khai | Phông CMGSans (`Medium`, `Bold`, `MediumItalic`, `BoldItalic`) lấy từ FreeShow đã cài; chưa cài → 404 |
| `POST /api/remote-view/start` · `/stop` · `/new-link` | Bearer | 204. Bật link xem từ xa (link hiện sau ~40 giây qua `dashboard.remoteView`), tắt, đổi mã link (mọi người ra hết) · 409 đổi link khi chưa bật |
| `PUT /api/remote-view/resolution` | Bearer | `{resolution: '480'\|'720'\|'1080'}` → 204, áp dụng cho mọi người xem từ xa, máy họ biết qua `beat` rồi tự mở lại hình |
| `PUT /api/remote-view/approval` | Bearer | `{approval: boolean}` → 204: bật / tắt duyệt người xem (24/12). Tắt thì người đang chờ được vào luôn |
| `POST /api/remote-view/people/:id/admit` · `DELETE /api/remote-view/people/:id` | Bearer | 204 cho người đang chờ vào · cho thoát / từ chối · 409 đã đủ 50 người |
| **Server riêng của người ở xa** (`remotePublicApp.ts`, không ở cổng 80): `GET /xem/:code` · `POST /api/xem/:code/join` `{name, device, password?}` · `POST /api/xem/:code/beat` `{token, quality, route}` · `POST /api/xem/:code/leave` `{token}` (204, tự huỷ tham gia) · `POST /xem-truc-tiep/:token` (lời mời WHEP, `application/sdp`) · `DELETE /xem-truc-tiep/:token/:session` · `GET /xem-hls/:token/:file` | mã link + mã phiên | join → `{token, seat}` (`watching` ngay khi đang tắt duyệt hoặc đúng mật khẩu), 401 sai mật khẩu, 409 đủ người, 429 sai 5 lần/10 phút; beat mỗi 4 giây → `{seat: waiting\|watching\|full\|removed, online, resolution}`; nối thẳng 201 + `Location`, 404 chưa phát, 502 không nối thẳng được (người xem tự dùng HLS); HLS và nối thẳng 403 khi chưa được vào |
| `POST /api/obs/cameras/lighten` | Bearer | 200 `{cameras: string[]}`: camera USB đặt trên 1080p / trên 30 hình/giây → 1080p 30 (`services/obsCameras.ts`; mất hình thì tự trả lại như cũ) · 409 không có camera nặng / camera không chạy được mức nhẹ hơn |
| `GET /api/obs/cameras` · `POST` `{id}` | Bearer | 200 `{devices: {id, name, usedBy}[]}` camera đang cắm vào máy chính · 201 `{name, scene, shown}` thêm vào cảnh đang phát, 409 đã có / không lên hình (29/12, `shared/usbCameras.ts`) |
| `PUT /api/obs/cameras/:id/power` `{on}` · `DELETE /api/obs/cameras/:id` | Bearer | 204, `:id` = nguồn trong cảnh: bật / tắt camera · gỡ (chỉ camera phần mềm thêm) · 409 đang phát mà cảnh không còn nguồn khác |
| `PUT /api/standby-image` (thân là ảnh `image/jpeg\|png\|webp`, ≤ 5 MB) | Bearer | 200 `{standbyImage}`: đổi ảnh nền màn chờ TV (`data/standby/`), TV đang ở màn chờ nhận `state` mới · 400 không phải ảnh / quá lớn |
| `DELETE /api/standby-image` | Bearer | 204, về nền mặc định theo mùa (bỏ cả video, dừng video đang chuyển) |
| `GET /api/standby-image` | công khai (TV đọc) | ảnh nền màn chờ (cache 7 ngày, địa chỉ có `?v=`) · 404 |
| `PUT` / `DELETE` / `GET /api/standby-logo` | như `standby-image` | logo màn chờ; bỏ thì về logo nhà thờ |
| `POST /api/standby-video` (thân là file video, ≤ 500 MB, ≤ 5 phút) | Bearer | 202, chuyển sang H264 chạy ngầm, tiến độ ở `dashboard.standby.job` · 409 đang phát sóng / đang chuyển video khác · 400 quá lớn |
| `GET /api/standby-video` | công khai (TV đọc) | MP4, có Range · 404 |
| `PUT /api/lyrics/source` `{source: 'network'\|'hdmi'\|'local'}` | Bearer | 200 `LyricsState` (nhận slide qua mạng nội bộ / dây HDMI / chiếu ngay trên máy chính) |
| `PUT /api/lyrics/local` `{screenId?, mode?, corner?, size?}` | Bearer | 200 `LyricsState` (kiểu "Máy này", 25/12) |
| `POST /api/lyrics/step` `{step: 'next'\|'previous'}` | Bearer | 204: chuyển slide PowerPoint / FreeShow trên máy chính · 409 không phải kiểu Máy này · 503 chưa mở phần mềm, chưa F5, FreeShow chưa bật API (câu lỗi nhiều dòng: dòng đầu là lỗi, sau là "Cách setting", web hiện nhỏ in nghiêng) |
| `POST /api/lyrics/freeshow-fix` | Bearer | 204: đóng FreeShow → bật API, máy 1 màn hình thì đặt cửa sổ chiếu ra ngoài màn hình → mở lại (tới 20 giây; ~7 giây sau API mới mở) · 409 không có gì phải chỉnh / FreeShow có nhiều cửa sổ chiếu · 503 FreeShow chưa chịu đóng (đang hỏi lưu bài) |
| `GET /api/lyrics/deck?app=powerpoint\|freeshow&show=&fresh=0\|1` | Bearer | 200 `SlideDeck` (`shared/slideDeck.ts`, 26/12): bảng slide của kiểu Máy này, PowerPoint = file trong thư mục (29/12); `show` trống = bài đang chiếu / vừa xem / bài đầu; `fresh=1` chụp lại ảnh PowerPoint; FreeShow đang tắt thì đọc thẳng file bài hát · 503 FreeShow đang mở mà chưa bật API (có "Cách setting") |
| `GET /api/lyrics/deck/picture?show=&index=` | Bearer | 200 `{picture: data URL}` ảnh 1 slide PowerPoint |
| `POST /api/lyrics/deck/show` `{app, showId, index, asPicture?}` | Bearer | 204: chiếu slide `index` (từ 1; 0 = từ đầu), tự mở cửa sổ chiếu · 409 FreeShow cần [Chỉnh giúp FreeShow] trước, hoặc đang chiếu Nhẹ máy mà file là game (gửi `asPicture: true` để vẫn chiếu bằng ảnh) |
| `POST /api/lyrics/deck/open` `{showId}` | Bearer | 204: mở file trong PowerPoint trên máy chính (chỉ file có trong danh sách) |
| `PUT /api/lyrics/deck/light-today` `{on}` | Bearer | 204: chiếu PowerPoint bằng ảnh tới khi tắt hệ thống |
| `POST /api/lyrics/deck/stop` `{app}` | Bearer | 204: tắt cửa sổ chiếu |
| `GET /api/lyrics/folders` · `POST …/:kind/pick` · `POST …/:kind/open` | Bearer (pick, open: chỉ máy chính) | 200 `{folders: SlideFolder[]}`, `kind` = powerpoint, shows, backgrounds, audio · 200 + `changed`: chờ người dùng chọn xong trong hộp của Windows · 204 mở File Explorer (29/12, `shared/slideFolders.ts`) |
| `GET /api/lyrics/freeshow-files` · `GET …/:id/picture` | Bearer | 200 `{media, audio, playing}` file trong thư mục của FreeShow · 200 `{picture: data URL}` |
| `POST /api/lyrics/freeshow-media/:id/play` · `DELETE /api/lyrics/freeshow-media` | Bearer | 204 chiếu ảnh / video nền, tự mở cửa sổ chiếu · 204 tắt hình nền |
| `POST /api/lyrics/freeshow-audio/:id/play` · `POST /api/lyrics/freeshow-audio` `{action: 'pause'\|'resume'\|'stop'}` | Bearer | 204 phát nhạc, thay bài đang phát · 204, 409 nhạc đã hết |
| `PUT /api/lyrics/hdmi` `{inputName?, mode?, corner?, size?}` | Bearer | 200 `LyricsState` · 400 nguồn không có trong OBS |
| `GET /api/slide-image.jpg` | công khai (OBS đọc) | ảnh slide mới nhất · 404 |
| `GET /live-powerpoint.cmd` (ngoài `/api`; tên cũ `/gui-loi-bai-hat.cmd` vẫn chạy) | công khai | file `Live-PowerPoint.cmd` cho laptop trình chiếu, đã điền địa chỉ máy live |

## Cổng https 8443: điện thoại làm camera (Daniel chốt 18/12)
`server/src/liveCameras.ts` mở `https://<IP>:8443` (chứng chỉ tự ký trong `data/tls/`, tự tạo lại khi đổi IP LAN). Mã bí mật = 6 ký tự (chữ thường + số, bỏ 0/o/1/l/i; Daniel chốt 18/12) trong link (`data/cameras.json`). Mỗi buổi live bắt đầu sạch (Daniel chốt 22/12 "xoá hẳn điện thoại"): **Tắt hệ thống live** xoá hết điện thoại (`sessionCleanup.endSession` → `liveCameras.forgetAll`), lần bật sau còn sót thì `createLiveCameras` xoá luôn, link cũ hết dùng. 1 địa chỉ mở sai mã 10 lần/phút → 429 cả với mã đúng (`CAMERA_WRONG_PER_MINUTE`).
- `GET /camera/<mã>`: trang `CameraPage` trên điện thoại (getUserMedia, Wake Lock, WHIP).
- `POST /api/camera/<mã>/status` `CameraReport {mode: {width, height, rate}|null, qualities}` → 204: điện thoại báo đang gửi mức nào (khi đổi + mỗi 10 giây, 24/12) · 400 · 404.
- `GET /api/camera/<mã>` → `{id, name, onAir, publishing, maxQuality}` (điện thoại hỏi mỗi giây; `onAir` = viền đỏ; `maxQuality` = người vận hành giới hạn độ nét) · 404 + câu "Link camera không đúng hoặc đã bị xoá…".
- `POST /whip/<mã>` (SDP) → chuyển tiếp từ `127.0.0.1` tới `http://127.0.0.1:8889/cam<N>/whip`; `Location` `/cam1/whip/<uuid>` viết lại thành `/whip/<mã>/<uuid>`. `PATCH`/`DELETE /whip/<mã>/<uuid>` tương tự.
- `CameraView = {id, name, link, publishing, onAir, signal, mode, qualities, maxQuality, rotation}` nằm trong `StudioState.cameras`. `publishing` lấy theo MediaMTX (path `camN` có hình, `mediamtxService.onlinePaths`). `signal`: `idle` chưa gửi · `ok` · `weak` (mất > 2% gói hoặc hình đứng, đọc `GET /v3/webrtcsessions/list` → `publishQuality.ts`) · `lost` (đã gửi từ lúc bật server rồi thôi).
- OBS (Daniel chốt 22/12, thay cảnh riêng ngày 18/12): Browser Source "Điện thoại N (camera)" mở `http://127.0.0.1[:PORT]/xem-camera/camN` (`CameraViewPage`, WHEP, `reroute_audio`, phủ kín khung) được thêm **đang ẩn** vào cảnh đang phát lúc bấm Thêm (OBS chưa nối thì thêm lúc OBS vừa nối), và mỗi khi điện thoại **vừa bắt đầu gửi hình** mà cảnh đang phát chưa có nguồn của nó (`liveCameras.syncObs` gọi từ sự kiện MediaMTX đổi; sửa lỗi 22/12: nguồn bị xoá trong OBS / chỉ nằm trong cảnh kiểu cũ thì OBS không nhận hình); tắt hệ thống và lần nối OBS đầu tiên sau khi bật thì gỡ mọi nguồn này (`services/sessionCleanup.ts`); lớp trình chiếu/HDMI tự nằm trên (`services/cameraObs.ts`). `CameraView.onAir` = nguồn đó đang hiện trong cảnh đang phát (hoặc cảnh "Điện thoại N" kiểu cũ đang phát). Cảnh kiểu cũ giữ nguyên tới khi xoá điện thoại.

## Phiên điều khiển (nhiều máy cùng lúc, Daniel chốt 16/12)
- Mỗi phiên = `{id, token, deviceName, isMainPc, since, lastSeen}`. Còn hiệu lực khi `now - lastSeen ≤ 30s`. Không giới hạn số máy. Code: `server/src/services/controlLock.ts` (+ test).
- `id` công khai (danh sách máy trong dashboard, "Cho thoát"); `token` chỉ máy đó biết.
- `lastSeen` được cập nhật khi có `control:ping`, gọi REST có Bearer hợp lệ, hoặc trình duyệt trả lời ping 15 giây của server (`pong`, 24/12). Đừng bỏ phần `pong`: cửa sổ bị che / thu nhỏ thì Edge ghìm đồng hồ của trang, `control:ping` giãn ra 60 giây một lần nên phiên hết hạn giữa buổi live.
- Hết hạn thật (`expired`: máy ngủ, mất wifi > 30 giây, server bật lại) thì trang tự vào lại 1 lần (`lib/sessionReentry.ts`; máy khác dùng PIN vừa nhập, không có thì về ô nhập PIN). Vừa vào lại chưa tới 10 giây đã hết hạn, hoặc bị cho thoát, thì hiện thông báo.
- Hết hạn hoặc bị máy chính cho thoát: server gửi `control:revoked` rồi đóng WS của máy đó.
- PIN so bằng `sha256(pin)` với hash đang dùng, qua `crypto.timingSafeEqual`.
