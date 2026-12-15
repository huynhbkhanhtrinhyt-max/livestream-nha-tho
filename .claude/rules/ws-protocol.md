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
- Query `?role=viewer` (TV/laptop xem) hoặc `?role=control&token=<token>` (trang điều khiển).
- Mọi message là JSON `{type, ...}`. Bên nhận **parse bằng zod**; message sai thì bỏ qua (log 1 dòng), không làm sập kết nối.
- Client tự nối lại sau 2s khi mất kết nối (`web/src/lib/wsClient.ts`). Mỗi lần nối (kể cả nối lại), viewer gửi `viewer:hello` rồi `viewer:status` gần nhất (`realViewerService`).
- Control gửi sai token thì server `close(4001)`; client nhận 4001 thì về màn hình khoá/đăng nhập, **không** tự nối lại. `role` lạ → `close(4000)`. Máy mất quyền (giành quyền / hết hạn / tắt hệ thống): server gửi `control:revoked` rồi `close(4001)` (`hub.revokeControl`).
- Server ping mỗi 15s; máy không trả lời 2 lần liền (TV mất wifi, tắt nguồn) bị ngắt, nên "Thiết bị xem live" luôn đúng. Tin nhắn tối đa 16 KB.
- Danh sách thiết bị theo **từng kết nối WS** (`presenceService`), không theo `tvId`: 2 máy trùng tên vẫn là 2 dòng.
- Server code: `server/src/ws/hub.ts` (+ `hub.test.ts` chạy WebSocket thật trên cổng tạm).

| Chiều | `type` | Nội dung |
|---|---|---|
| Viewer → Server | `viewer:hello` | `{tvId, tvName, device: DeviceInfo}` |
| Viewer → Server | `viewer:status` | `{playback: 'webrtc'\|'hls'\|'none', state: 'idle'\|'connecting'\|'playing'\|'offline'\|'error'\|'unsupported'}` |
| Control → Server | `control:ping` | `{}`, mỗi 10s (giữ khoá điều khiển) |
| Server → Viewer | `state` | `{streamOnline, standbyText, ticker: Ticker\|null}`, gửi **ngay khi kết nối** |
| Server → Viewer | `stream:status` | `{online}` |
| Server → Viewer | `ticker:show` | `{ticker: Ticker}` |
| Server → Viewer | `ticker:hide` | `{}` |
| Server → Viewer | `player:restart` | `{}`, khởi động lại player trong trang |
| Server → Control | `dashboard` | `{dashboard: Dashboard}` (xem dưới); gửi khi có thay đổi + mỗi 2s |
| Server → Control | `control:revoked` | `{reason: 'takeover'\|'expired'\|'shutdown'}` |

`Dashboard = {lanUrl, internet: 'ok'|'slow'|'down'|'unknown', obs: ObsState, stream: {mediamtxUp, online, bitrateKbps, readers}, viewers: TvPresence[], restream: {facebook: RestreamStatus, youtube: RestreamStatus}, ticker: Ticker|null}`

Từ 16/12 mọi trường đều là dữ liệu thật (`server/src/liveServer.ts` nối các service vào `dashboardService`). `internet` = `'unknown'` cho tới lần kiểm tra đầu tiên.

### Kiểu dữ liệu
- `ObsState = {status: 'off'|'starting'|'ready'|'error', problem: string|null, streaming, startedAt: number|null, scenes: string[], currentScene: string|null}`. `problem` là lý do bằng lời đời thường khi `status = 'error'`. `scenes` đã bỏ cảnh tên bắt đầu bằng `_`.
- `stream.mediamtxUp`: API MediaMTX trả lời được (thành `false` sau 2 lần hỏi lỗi liên tiếp). `stream.online`: path `live` đang có hình.
- `Ticker = {id, text (1..200 ký tự), repeat (1..5), startedAt}`.
- `RestreamStatus = {configured, state: 'stopped'|'starting'|'running'|'retrying'|'error', since: number|null, lastError: string|null}`. `lastError` đã che stream key.
- `DeviceInfo = {kind, label, webrtc, hlsNative, mse, ua (≤300 ký tự), screen}`. `kind` ∈ `samsung-tizen | lg-webos | fire-tv | android-tv | smart-tv | mobile | desktop`.
- `TvPresence = {tvId, tvName, device: DeviceInfo, playback, state, connectedAt}`. "Thiết bị xem live" trên UI chỉ lọc `state === 'playing'`.
- Thời gian là số mili-giây (`Date.now()`).

## REST `/api/*`
Body được validate bằng zod **ở route**. Lỗi luôn là `{error: '<câu tiếng Việt>'}` (`apiErrorSchema`). Có `Bearer` nghĩa là cần header `Authorization: Bearer <token>` của khoá điều khiển (`requireControl`). "Máy chính" nghĩa là `isLocalRequest` đúng (loopback hoặc trùng IPv4 của máy).

| Method + path | Quyền | Kết quả |
|---|---|---|
| `GET /api/status` | công khai | `{streamOnline, standbyText}`; `start-all.ps1` gọi để chờ server sẵn sàng |
| `POST /api/control/login` `{pin?, deviceName}` | công khai; 5 lần sai/phút/IP; **máy chính không cần PIN** | 200 `{token, isMainPc}` · 401 `{error, code: 'pin-required'\|'wrong-pin'}` · 409 `{holder, since, canTakeover}` · 429 |
| `GET /api/control/session` | Bearer | 200 `{deviceName, isMainPc}` (vào lại phiên khi tải lại trang) · 403 |
| `POST /api/control/takeover` `{deviceName}` | chỉ máy chính | 200 `{token, isMainPc}` · 403 |
| `POST /api/control/logout` | Bearer | 204 |
| `POST /api/obs/stream/start` · `POST /api/obs/stream/stop` | Bearer | 200 `ObsState` · 503 OBS chưa kết nối |
| `POST /api/obs/scene` `{sceneName}` | Bearer | 200 `ObsState` · 503 |
| `POST /api/obs/launch` | Bearer | 200 `ObsState` |
| `POST /api/ticker` `{text, repeat}` | Bearer | 200 `Ticker` (text trim 1..200, repeat 1..5, mặc định 2) |
| `DELETE /api/ticker` | Bearer | 204 |
| `POST /api/restream/:target/start` · `.../stop` (`target` = `facebook`\|`youtube`) | Bearer | 200 `RestreamStatus` · 409 chưa phát · 400 chưa cấu hình |
| `POST /api/tvs/restart` | Bearer | 204, phát `player:restart` tới mọi viewer |
| `POST /api/system/shutdown` | Bearer + chỉ máy chính | 202 (dừng FB/YT → MediaMTX → server) · 409 nếu đang phát |
| `POST /api/devices/report` | công khai, giới hạn tần suất | 204, ghi `data/device-reports.json` (giữ ≤ 200 bản) |

## Khoá điều khiển (1 máy)
- Khoá = `{token, deviceName, ip, since, lastSeen}`. Còn hiệu lực khi `now - lastSeen ≤ 30s`. Code: `server/src/services/controlLock.ts` (+ test).
- Cùng địa chỉ IP đăng nhập lại (tải lại trang, tab mới, React StrictMode) thì cấp phiên mới thay phiên cũ; khác IP thì 409.
- `lastSeen` được cập nhật khi có `control:ping` hoặc gọi REST có Bearer hợp lệ.
- Hết hạn hoặc bị giành quyền: server gửi `control:revoked` rồi đóng WS của máy cũ.
- PIN so bằng `sha256(pin)` với hash đang dùng, qua `crypto.timingSafeEqual`.
