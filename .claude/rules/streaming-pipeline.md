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
                 ├─ runOnReady ffmpeg: Opus → AAC → path "live-aac"
                 │     ├─ HLS :8888 (mpegts, trễ ~5s)  → TV không có WebRTC [đường phụ]
                 │     └─ RTSP :8554 → ffmpeg restream → Facebook/YouTube
                 └─ API :9997 (127.0.0.1) → mediamtxService (online?, bitrate)
```

## Codec: không đổi khi chưa có lý do
- **Video H264 profile baseline, B-frames = 0**, keyframe 2s, CBR ~3500 kbps, 1080p30 (máy yếu thì 720p30). WebRTC không chạy được B-frame. Facebook/YouTube cần keyframe ≤ 2s.
- **Audio Opus** 48 kHz trên path `live` (bắt buộc cho WebRTC). Path `live-aac` là **AAC 160k 48 kHz** cho HLS (TV đọc AAC tốt hơn Opus) và cho FB/YT (RTMP/FLV cần AAC).
- Restream FB/YT dùng `-c copy` từ `live-aac`, **không mã hoá lại** (máy chính chỉ mã hoá 1 lần ở OBS).

## MediaMTX (`mediamtx/mediamtx.yml`)
- Lấy file mặc định **đúng phiên bản đã tải**, chỉ sửa các khoá ghi trong T2 của plan. Tên khoá thay đổi giữa các phiên bản: đối chiếu trước khi sửa.
- `authInternalUsers`: publish/api/metrics/pprof chỉ từ `127.0.0.1`/`::1`; read/playback cho mọi IP.
- `paths`: chỉ `live` và `live-aac` (bỏ `all_others`).
- IP LAN được bơm qua biến môi trường `MTX_WEBRTCADDITIONALHOSTS` lúc khởi động (`start-all.ps1`), không ghi cứng trong yml.
- Field API (`ready`, `bytesReceived`, `readers`…): **curl `http://127.0.0.1:9997/v3/paths/list` xác nhận** trước khi code.

## Trình duyệt (web/src/lib)
- **URL luôn dựng từ `location.hostname`** (cùng 1 bản build chạy với mọi IP):
  - WHEP: `http://${location.hostname}:8889/live/whep`
  - HLS: `http://${location.hostname}:8888/live-aac/index.m3u8`
  - Hằng số cổng/path nằm trong `web/src/config.ts`.
- **`whepClient.ts`** (non-trickle):
  - Tạo `RTCPeerConnection({iceServers: []})` (LAN, không cần STUN), `addTransceiver('video'|'audio', {direction:'recvonly'})`.
  - Gom các track vào **một** `MediaStream`.
  - Chờ ICE gathering xong (tối đa 2s) rồi `POST` SDP (`Content-Type: application/sdp`). `404` nghĩa là chưa phát (không phải lỗi).
  - Lưu header `Location` để `DELETE` khi dừng.
  - Báo lỗi khi `failed`/`closed`, hoặc `disconnected` quá 5s.
- **`hlsPlayer.ts`**: dùng `Hls.isSupported()` thì hls.js (`liveSyncDurationCount: 2`), không thì gán `video.src` (HLS native của TV/Safari).
- **`usePlayer.ts`** (state `idle|connecting|playing|offline|error|unsupported`):
  - Có WebRTC thì dùng WHEP. WHEP lỗi (không phải 404) **2 lần liền** thì chuyển HLS cho phiên đó. `?mode=hls` ép HLS.
  - Thử lại sau 2 → 4 → 8 → 10s (giữ 10s). Nhận `stream:status {online:true}` thì thử lại ngay.
  - Watchdog: đang `playing` mà `video.currentTime` đứng yên 6s thì khởi động lại player.
  - `player:restart` → khởi động lại **trong trang**, **không `location.reload()`**. Reload làm mất quyền phát có tiếng, TV lại phải có người bấm.
  - Mỗi lần đổi state → gửi `viewer:status` qua WS.
- Khung **Xem live** trên trang điều khiển dùng chung `whepClient`, mở WS với `role=control`, nên **không** tính vào "Thiết bị xem live".
- Không có Wake Lock (cần https). Không dùng STUN/TURN. Không tải gì từ internet.

## OBS (qua `obsService`, `obs-websocket-js` v5)
- Request: `GetSceneList`, `GetStreamStatus`, `StartStream`, `StopStream`, `SetCurrentProgramScene`.
- Event: `StreamStateChanged`, `CurrentProgramSceneChanged`, `SceneListChanged`.
- **Gọi thử với bản OBS đã cài để xác nhận tên.**
- Cảnh có tên bắt đầu bằng `_` là cảnh phụ (vd `_Lời bài hát`), **ẩn khỏi** nút chọn cảnh.
- Mở OBS: `spawn(OBS_PATH, ['--disable-shutdown-check','--minimize-to-tray'], {cwd: dirname(OBS_PATH), detached: true})`. OBS phải chạy với cwd là thư mục chứa exe.

## Restream (ffmpeg)
`ffmpeg -hide_banner -loglevel warning -rtsp_transport tcp -i rtsp://127.0.0.1:8554/live-aac -c copy -f flv <URL>`.
- Sống quá 5 giây thì coi là `running`.
- Thoát ngoài ý muốn mà vẫn muốn phát thì chuyển `retrying`, chạy lại sau 3s.
- Dừng: ghi `q` vào stdin, 3s chưa thoát thì `kill()`.
- **Che stream key** trước khi log hoặc đưa lỗi lên UI.
