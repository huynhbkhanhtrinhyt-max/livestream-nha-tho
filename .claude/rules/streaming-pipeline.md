---
paths:
  - "mediamtx/**"
  - "web/src/lib/**"
  - "web/src/hooks/usePlayer.ts"
  - "server/src/services/*stream*"
  - "server/src/services/*mediamtx*"
  - "server/src/services/*obs*"
  - "scripts/test-stream.ps1"
---
# Đường đi tín hiệu (streaming pipeline)

```
OBS ──WHIP──► MediaMTX path "live" (H264 baseline + Opus)
                 ├─ WebRTC/WHEP :8889  → trình duyệt (trễ < 1s)          [đường chính]
                 ├─ runOnAvailable ffmpeg: Opus → AAC → path "live-aac"
                 │     ├─ HLS :8888 (mpegts, trễ ~5s)  → TV không có WebRTC [đường phụ]
                 │     └─ RTSP :8554 → ffmpeg restream → Facebook/YouTube
                 └─ API :9997 (127.0.0.1) → mediamtxService (online?, bitrate)
```

## Codec: không đổi khi chưa có lý do
- **Video H264 profile baseline, B-frames = 0**, keyframe 2s, CBR ~3500 kbps, 1080p30 (máy yếu thì 720p30). WebRTC không chạy được B-frame. Facebook/YouTube cần keyframe ≤ 2s.
- **Audio Opus** 48 kHz trên path `live` (bắt buộc cho WebRTC). Path `live-aac` là **AAC 160k 48 kHz** cho HLS (TV đọc AAC tốt hơn Opus) và cho FB/YT (RTMP/FLV cần AAC).
- Restream FB/YT dùng `-c copy` từ `live-aac`, **không mã hoá lại** (máy chính chỉ mã hoá 1 lần ở OBS).

## MediaMTX (`mediamtx/mediamtx.yml`, bản **v1.22.1**)
- Lấy file mặc định **đúng phiên bản đã tải**, chỉ sửa các dòng đánh dấu `# [LiveStream]`. Tên khoá đổi giữa các phiên bản: đối chiếu trước khi sửa. `scripts/tai-mediamtx.ps1` tải đúng v1.22.1; muốn lên bản mới thì dựng lại yml từ file mặc định của bản đó.
- Đã sửa so với mặc định:
  - `api: true`, `apiAddress: 127.0.0.1:9997`.
  - `rtspAddress: 127.0.0.1:8554` + `rtspTransports: [tcp]`: RTSP chỉ cho ffmpeg trên máy này, không mở UDP 8000/8001. ffmpeg đọc/ghi RTSP luôn kèm `-rtsp_transport tcp`.
  - `rtmp: false`, `srt: false`, `moq: false` (v1.22 bật sẵn MoQ ở cổng 8892/8893, không dùng).
  - `hlsVariant: mpegts`. Giữ mặc định: `webrtcAddress: :8889`, `webrtcLocalUDPAddress: :8189`, `hlsAddress: :8888`, `hlsSegmentDuration: 1s`.
- `authInternalUsers`: publish/api/metrics/pprof chỉ từ `127.0.0.1`/`::1`; read/playback cho mọi IP.
- `paths`: `live`, `live-aac` và `~^cam[1-8]$` (điện thoại làm camera, 18/12; publisher là server Node chuyển tiếp WHIP từ 127.0.0.1) (bỏ `all_others`). Hook là **`runOnAvailable`** + `runOnAvailableRestart: true` (file mặc định v1.22 không còn `runOnReady`).
- IP LAN được bơm qua biến môi trường `MTX_WEBRTCADDITIONALHOSTS` lúc khởi động (`start-all.ps1`), không ghi cứng trong yml. Biến `MTX_<TÊN KHOÁ VIẾT HOA>` ghi đè được mọi khoá.
- **API `GET /v3/paths/list` (đã curl với v1.22.1):** mỗi item có `name`, `online` (đang có hình), `available`, `inboundBytes`, `outboundBytes`, `readerCount`, `tracks2`. Trường cũ `ready`, `bytesReceived`, `readers`, `tracks` vẫn còn nhưng đã lỗi thời: `mediamtxService` đọc trường mới, thiếu mới dùng trường cũ.
- **HLS v1.22:** lần đầu gọi `.../index.m3u8` trả **302** sang `?cookieCheck=1` rồi mới 200 (lần đầu ~3s để tạo muxer). hls.js và trình duyệt tự theo redirect; kiểm lại trên TV thật ở T9.
- Đo thử 16/12 trên máy dev (luồng test 720p): `live-aac` có hình sau `live` ~2,5s; server báo có hình ~1,7s sau khi bật luồng, mất hình < 0,2s sau khi tắt (chu kỳ hỏi 2s nên tối đa ~2s). Player có sẵn `http://127.0.0.1:8889/live` chạy được trong Chromium (1280×720, có tiếng).
- Thử trên máy dev mà **không** bật hộp hỏi tường lửa của Windows: đặt `MTX_WEBRTCADDRESS=127.0.0.1:8889`, `MTX_HLSADDRESS=127.0.0.1:8888`, `MTX_WEBRTCLOCALUDPADDRESS=127.0.0.1:8189` (thêm `MTX_WEBRTCIPSFROMINTERFACES=false` và `MTX_WEBRTCADDITIONALHOSTS=127.0.0.1` nếu cần xem WebRTC) trước khi bật MediaMTX.

## Trình duyệt (web/src/lib)
- **URL luôn dựng từ `location.hostname`** (cùng 1 bản build chạy với mọi IP):
  - WHEP: `http://${location.hostname}:8889/live/whep`
  - HLS: `http://${location.hostname}:8888/live-aac/index.m3u8`
  - Hằng số cổng/path nằm trong `web/src/config.ts`.
- File: `web/src/lib/player/` — `whepClient.ts` (phiên WHEP), `whepDriver.ts` / `hlsDriver.ts` (cách phát, cùng interface `PlayerDriver`), `playback.ts` (bấm phát + watchdog), `whepStats.ts` + `audioMeter.ts` (số đo "Kiểm tra nhanh").
- **`whepClient.ts`** (non-trickle):
  - Tạo `RTCPeerConnection({iceServers: []})` (LAN, không cần STUN), `addTransceiver('video'|'audio', {direction:'recvonly'})`.
  - Gom các track vào **một** `MediaStream`.
  - Chờ ICE gathering xong (tối đa 2s) rồi `POST` SDP (`Content-Type: application/sdp`). `404` nghĩa là chưa phát (không phải lỗi).
  - Lưu header `Location` để `DELETE` khi dừng.
  - Báo lỗi khi `failed`/`closed`, hoặc `disconnected` quá 5s.
- **`hlsDriver.ts`**: tải `hls.js/light` khi cần (dynamic import); `Hls.isSupported()` thì hls.js (`liveSyncDurationCount: 2`), không thì gán `video.src` (HLS native của TV/Safari). Manifest 404 = chưa phát.
- **`usePlayer.ts`** (state `idle|connecting|playing|offline|error|unsupported`):
  - Có WebRTC thì dùng WHEP. WHEP lỗi thật (HTTP khác 404, ICE/kết nối hỏng, hình đứng) **2 lần liền** thì chuyển HLS. Mất mạng chốc lát (`fetch` lỗi, `WhepNetworkError` → `'network'`) **không tính**. Bị chuyển sang HLS thì 60 giây sau thử lại WebRTC, lần sau 5 phút, bị chuyển 3 lần thì ở HLS tới khi tải lại trang (`lib/player/fallbackPolicy.ts`, 20/12: TV ở HLS trễ ~5 giây gây vọng tiếng với loa trong phòng). `?mode=hls` ép HLS, không thử lại WebRTC.
  - Bộ đo tiếng (`AudioContext`, `createLazyAudioMeter`) chỉ tạo khi cần số đo (`wantsAudioLevel`, tức điện thoại đang mở "Kiểm tra nhanh"); tạo lỗi thì bỏ qua, vẫn phát.
  - Thử lại sau 2 → 4 → 8 → 10s (giữ 10s). Nhận `stream:status {online:true}` thì thử lại ngay.
  - Watchdog: đang `playing` mà `video.currentTime` đứng yên 6s, hoặc nối được mà 15s chưa ra hình, thì khởi động lại player. Video đang tạm dừng (chờ người bấm) thì không tính.
  - `play()` bị chặn (`NotAllowedError`) → nút **Bấm để xem** (`TapToPlay`) trong trang.
  - Mức tiếng cho "Kiểm tra nhanh" đo bằng Web Audio (`audioMeter.ts`): `audioLevel` của `getStats()` luôn = 0 khi thẻ video đang tắt tiếng.
  - `player:restart` → khởi động lại **trong trang**, **không `location.reload()`**. Reload làm mất quyền phát có tiếng, TV lại phải có người bấm.
  - Mỗi lần đổi state → gửi `viewer:status` qua WS.
- Khung **Xem live** trên trang điều khiển dùng chung `whepClient`, mở WS với `role=control`, nên **không** tính vào "Thiết bị xem live".
- Không có Wake Lock (cần https). Không dùng STUN/TURN. Không tải gì từ internet.

## OBS (qua `obsService`, `obs-websocket-js` v5)
- Request: `GetSceneList`, `GetStreamStatus`, `StartStream`, `StopStream`, `SetCurrentProgramScene`. Lớp trình chiếu (`obsOverlay.ts`): `GetInputList`, `GetVideoSettings`, `CreateInput` (`browser_source`), `GetSceneItemId` (lỗi mã **600** = cảnh chưa có), `CreateSceneItem`, `SetInputSettings`, `GetSceneItemList` + `SetSceneItemIndex` (index 0 = dưới cùng; lớp luôn ở index lớn nhất). Đã thử với OBS 33.0.3 (obs-websocket 5.7.6) ngày 16/12.
- Lớp trình chiếu **tự thêm + giữ trên cùng** (Daniel chốt 20/12): OBS vừa nối hoặc danh sách cảnh đổi → thêm vào cảnh còn thiếu; event `SceneItemCreated` / `SceneItemListReindexed` → đưa lớp lên trên cùng cảnh đó. Các lệnh chạy lần lượt (`serial`) để không tạo nguồn trùng. OBS từ chối thì `inObs=false` → khung vàng "Thêm vào OBS" ở đầu thẻ Thiết bị trình chiếu.
- Mật khẩu OBS: Cài đặt trên web → `.env` `OBS_WS_PASSWORD` → tự đọc `%APPDATA%\obs-studio\plugin_config\obs-websocket\config.json` (`lib/obsConfig.ts`). Đổi trên web thì `obsService.reconnect()`.
- Thứ tự nút cảnh: `GetSceneList` trả cảnh **ngược** với danh sách trong OBS (index 0 = dưới cùng), nên `visibleScenes` sắp `sceneIndex` giảm dần (đã xác nhận với OBS thật 16/12).
- Event: `StreamStateChanged`, `CurrentProgramSceneChanged`, `SceneListChanged`.
- **Gọi thử với bản OBS đã cài để xác nhận tên.**
- Cảnh có tên bắt đầu bằng `_` là cảnh phụ, **ẩn khỏi** nút chọn cảnh.
- Mở OBS: `spawn(OBS_PATH, ['--disable-shutdown-check','--minimize-to-tray'], {cwd: dirname(OBS_PATH), detached: true})`. OBS phải chạy với cwd là thư mục chứa exe.

## Restream (ffmpeg) — `server/src/services/restreamService.ts`
`ffmpeg -hide_banner -loglevel warning -rtsp_transport tcp -i rtsp://127.0.0.1:8554/live-aac -c copy -f flv <URL>`.
- Sống quá 5 giây thì coi là `running`.
- Thoát ngoài ý muốn mà vẫn muốn phát thì chuyển `retrying`, chạy lại sau 3s.
- Dừng: ghi `q` vào stdin, 3s chưa thoát thì `kill()`. stdin luôn có listener `'error'` (ffmpeg vừa chết thì ghi `q` gây EPIPE, không bắt là sập cả server).
- **Che stream key** trước khi log hoặc đưa lỗi lên UI.
