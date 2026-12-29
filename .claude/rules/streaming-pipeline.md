---
paths:
  - "mediamtx/**"
  - "web/src/lib/**"
  - "web/src/hooks/usePlayer.ts"
  - "server/src/services/*stream*"
  - "server/src/services/*mediamtx*"
  - "server/src/services/*obs*"
  - "server/src/services/{cameraObs,cameraControl,studioService,sessionCleanup}.ts"
  - "server/src/services/{hdmi,liveChrome,source,local}*.ts"
  - "server/src/services/media/**"
  - "scripts/doc-powerpoint.ps1"
  - "scripts/lib/man-hinh-chieu.ps1"
  - "server/src/live*.ts"
  - "server/src/lib/obs*.ts"
  - "server/src/ws/preview*.ts"
  - "scripts/test-stream.ps1"
---
# Đường đi tín hiệu (streaming pipeline)

```
OBS ──WHIP──► MediaMTX path "live" (H264 baseline + Opus)
                 ├─ WebRTC/WHEP :8889  → trình duyệt (trễ < 1s)          [đường chính]
                 ├─ runOnAvailable ffmpeg: Opus → AAC → path "live-aac"
                 │     ├─ HLS :8888 (mpegts, trễ ~5s)  → TV không có WebRTC [đường phụ]
                 │     └─ RTSP :8554 → ffmpeg restream → Facebook/YouTube
                 ├─ path "live-low" runOnDemand ffmpeg: 480p H264 + Opus copy → WHEP  [bản nhẹ: điện thoại / mạng yếu]
                 └─ API :9997 (127.0.0.1) → mediamtxService (online?, bitrate)
```

## Codec: không đổi khi chưa có lý do
- **Video H264 profile baseline, B-frames = 0**, keyframe 2s, CBR ~3500 kbps, 1080p30 (máy yếu thì 720p30). WebRTC không chạy được B-frame. Facebook/YouTube cần keyframe ≤ 2s.
- **Audio Opus** 48 kHz trên path `live` (bắt buộc cho WebRTC). Path `live-aac` là **AAC 160k 48 kHz** cho HLS (TV đọc AAC tốt hơn Opus) và cho FB/YT (RTMP/FLV cần AAC).
- **OBS nén bằng card NVIDIA** khi máy có (25/12, `scripts/lib/obs-nen-hinh.ps1` tự chuyển lúc bật): NVENC H.264 P4, Ultra Low Latency, baseline, CBR. So với x264 `zerolatency` (đọc SPS): cùng baseline, cấp 4.0, không đảo thứ tự khung, chỉ khác số khung tham chiếu 3 so với 1. Smart TV thật xem WebRTC 1080p tốt (25/12); giả lập TV LG (HLS) và TCL (WebRTC): 30 hình/giây, 0 khựng. Chưa thử TV LG / TCL thật.
- Restream FB/YT dùng `-c copy` từ `live-aac`, **không mã hoá lại** (máy chính chỉ mã hoá 1 lần ở OBS).
- **Bản nhẹ `live-low`** (Daniel chọn 22/12): ngoại lệ duy nhất có mã hoá lại trên máy chính, **chỉ chạy khi có máy xem path này** (`runOnDemand`, không ai xem 15 giây thì tự tắt). ffmpeg đọc `live`: `scale=-2:480,fps=30`, libx264 `veryfast` + `zerolatency` baseline, 900 kbps, keyframe 60 khung, không B-frame, giải mã 1 luồng (`-threads 1` trước `-i`, tránh trễ thêm khung) + mã hoá 2 luồng; tiếng **copy Opus** (WebRTC cần Opus). Đo 22/12 trên máy dev (8 luồng, hình thử 1080p30 có nhiễu như camera): ~36% 1 nhân (~4,5% cả máy), ~50 MB RAM, 1 tiến trình dù bao nhiêu máy xem.

## MediaMTX (`mediamtx/mediamtx.yml`, bản **v1.22.1**)
- Lấy file mặc định **đúng phiên bản đã tải**, chỉ sửa các dòng đánh dấu `# [LiveStream]`. Tên khoá đổi giữa các phiên bản: đối chiếu trước khi sửa. `scripts/tai-mediamtx.ps1` tải đúng v1.22.1; muốn lên bản mới thì dựng lại yml từ file mặc định của bản đó.
- Đã sửa so với mặc định:
  - `api: true`, `apiAddress: 127.0.0.1:9997`.
  - `rtspAddress: 127.0.0.1:8554` + `rtspTransports: [tcp]`: RTSP chỉ cho ffmpeg trên máy này, không mở UDP 8000/8001. ffmpeg đọc/ghi RTSP luôn kèm `-rtsp_transport tcp`.
  - `rtmp: false`, `srt: false`, `moq: false` (v1.22 bật sẵn MoQ ở cổng 8892/8893, không dùng).
  - `hlsVariant: mpegts`. Giữ mặc định: `webrtcAddress: :8889`, `webrtcLocalUDPAddress: :8189`, `hlsAddress: :8888`, `hlsSegmentDuration: 1s`.
- `authInternalUsers`: publish/api/metrics/pprof chỉ từ `127.0.0.1`/`::1`; read/playback cho mọi IP.
- `paths`: `live`, `live-aac`, `live-low` và `~^cam[1-8]$` (điện thoại làm camera, 18/12; publisher là server Node chuyển tiếp WHIP từ 127.0.0.1) (bỏ `all_others`). Hook là **`runOnAvailable`** + `runOnAvailableRestart: true` (file mặc định v1.22 không còn `runOnReady`).
- `live-low`: `runOnDemand` + `runOnDemandRestart: true`, `runOnDemandStartTimeout: 10s`, `runOnDemandCloseAfter: 15s`. Đã thử 22/12 (MediaMTX riêng ở cổng khác + luồng thử, Edge headless xem WHEP): có hình **854×480 ~30 khung/giây + tiếng Opus**, trả lời WHEP sau ~1–4 s (khởi động ffmpeg + chờ keyframe), không còn ai xem thì ~15 s sau ffmpeg tự tắt ("not needed by anyone"). **Chưa phát** (`live` không có hình) mà xin `live-low` thì MediaMTX chờ hết 10 s rồi trả **400** "source of path 'live-low' has timed out" (không phải 404 như `live`) → web chỉ xin bản nhẹ khi luồng chính đang có hình. MediaMTX tự nạp lại yml khi file đổi.
- **Người xem từ xa nối thẳng** (khuya 24/12): `mediamtx/xem-xa.yml` là MediaMTX thứ hai, server tự chạy ở cổng trống của 127.0.0.1 khi bật link, kéo `live` / `live-low-720` / `live-low` qua RTSP. `webrtcLocalUDPAddress` trống + STUN: chỉ đưa ra địa chỉ internet (IPv4 + IPv6), 2 bên cùng gửi nên đi xuyên được modem, không mở cổng. Đo ở máy dev: trả lời 0,15 giây, có hình sau 1,3–3,6 giây, giữ sẵn 0,28 giây (`jitterBufferTarget` 300), 30 hình/giây. Mạng chặn UDP hoặc NAT đối xứng cả 2 đầu thì không nối được → HLS.
- `live-xa` / `live-xa-720` (24/12, đường dự phòng của người xem từ xa; `live-xa` cả cho TV mạng yếu): `runOnDemand` đọc `live-aac` → 480p 900 kbps / 720p 2000 kbps + copy AAC, chỉ phát HLS, khung chính mỗi 1 giây (`-g 30`) cho đỡ trễ. Người vận hành chọn 1080p thì lấy thẳng `live-aac`, không nén lại. Đi qua đường hầm Cloudflare được vì là http. MediaMTX v1.22 cần mã phiên cho mỗi máy xem HLS: gọi `index.m3u8` không cookie thì nó gắn `?session=…` vào playlist con, server chỉ việc chuyển tiếp tham số đó.
- IP LAN được bơm qua biến môi trường `MTX_WEBRTCADDITIONALHOSTS` lúc khởi động (`start-all.ps1`), không ghi cứng trong yml. Biến `MTX_<TÊN KHOÁ VIẾT HOA>` ghi đè được mọi khoá.
- **API `GET /v3/paths/list` (đã curl với v1.22.1):** mỗi item có `name`, `online` (đang có hình), `available`, `inboundBytes`, `outboundBytes`, `readerCount`, `tracks2`. Trường cũ `ready`, `bytesReceived`, `readers`, `tracks` vẫn còn nhưng đã lỗi thời: `mediamtxService` đọc trường mới, thiếu mới dùng trường cũ.
- **HLS v1.22:** lần đầu gọi `.../index.m3u8` trả **302** sang `?cookieCheck=1` rồi mới 200 (lần đầu ~3s để tạo muxer). hls.js và trình duyệt tự theo redirect; kiểm lại trên TV thật ở T9.
- Đo thử 16/12 trên máy dev (luồng test 720p): `live-aac` có hình sau `live` ~2,5s; server báo có hình ~1,7s sau khi bật luồng, mất hình < 0,2s sau khi tắt (chu kỳ hỏi 2s nên tối đa ~2s). Player có sẵn `http://127.0.0.1:8889/live` chạy được trong Chromium (1280×720, có tiếng).
- Thử trên máy dev mà **không** bật hộp hỏi tường lửa của Windows: đặt `MTX_WEBRTCADDRESS=127.0.0.1:8889`, `MTX_HLSADDRESS=127.0.0.1:8888`, `MTX_WEBRTCLOCALUDPADDRESS=127.0.0.1:8189` (thêm `MTX_WEBRTCIPSFROMINTERFACES=false` và `MTX_WEBRTCADDITIONALHOSTS=127.0.0.1` nếu cần xem WebRTC) trước khi bật MediaMTX.

## Trình duyệt (web/src/lib)
- **URL luôn dựng từ `location.hostname`** (cùng 1 bản build chạy với mọi IP):
  - WHEP: `http://${location.hostname}:8889/live/whep` (bản nhẹ: `.../live-low/whep`, `whepUrl(host, 'low')`)
  - HLS: `http://${location.hostname}:8888/live-aac/index.m3u8` (bản nhẹ: `.../live-xa/...`, `hlsUrl(host, 'low')`)
  - Hằng số cổng/path nằm trong `web/src/config.ts`.
- **Bản nhẹ / bản đầy đủ** (`lib/player/qualityPolicy.ts` + test, 22/12), chỉ cho máy xem live (`usePlayer(..., { adaptive: true })` ở `ViewerScreen`); khung Xem live của trang điều khiển và HLS có sẵn của TV luôn bản đầy đủ:
  - TV / laptop ở bản nhẹ mà vẫn `weak` liên tục 20 s (`stuckWeak`, 24/12) → HLS 480p (`live-xa`, trễ hơn nhưng chịu được mất gói); 5 phút sau thử lại WebRTC 1 lần. Điện thoại thì không (cần trễ thấp khi đi kiểm tra).
  - Loại máy lấy bằng `currentKind()`: tự nhận là điện thoại mà `maxTouchPoints` = 0 thì là TV (BrowseHere của TV TCL giả làm iPad / Android).
  - Mặc định: điện thoại (`DeviceKind` `mobile`) bản nhẹ, TV/laptop bản đầy đủ. `?quality=low|high` ép 1 bản, không tự đổi.
  - Bản đầy đủ mà `quality` = `weak` liên tục 8 s → bản nhẹ (trong trang, không reload). Ở bản nhẹ tốt 5 phút → thử lại bản đầy đủ **1 lần**; yếu lại thì ở bản nhẹ tới khi tải lại trang.
  - Bản nhẹ **chưa ra hình** mà lỗi (400/404/hết giờ/WebRTC hỏng, trừ mất mạng) → xem ngay bản đầy đủ, chặn bản nhẹ 1 phút (lần 2 trở đi 5 phút). Lỗi bản nhẹ **không** tính vào đếm lỗi chuyển HLS. Bản nhẹ đang xem mà rớt thì thử lại bản nhẹ như thường.
  - Máy xem gửi `variant` trong `viewer:status`; "Thiết bị xem live" ghi "· Bản nhẹ". `/kiem-tra` có nút "Thử bản nhẹ" + dòng "Chất lượng hình khi xem".
  - Đổi bản = đóng phiên WHEP cũ rồi mở phiên mới: màn hình "Đang kết nối…" ~1–4 s.
- File: `web/src/lib/player/` — `whepClient.ts` (phiên WHEP), `whepDriver.ts` / `hlsDriver.ts` (cách phát, cùng interface `PlayerDriver`), `playback.ts` (bấm phát + watchdog), `whepStats.ts` + `audioMeter.ts` (số đo "Kiểm tra nhanh").
- **`whepClient.ts`** (non-trickle):
  - Tạo `RTCPeerConnection({iceServers: []})` (LAN, không cần STUN), `addTransceiver('video'|'audio', {direction:'recvonly'})`.
  - Gom các track vào **một** `MediaStream`.
  - Chờ ICE gathering xong (tối đa 2s) rồi `POST` SDP (`Content-Type: application/sdp`). `404` nghĩa là chưa phát (không phải lỗi).
  - Lưu header `Location` để `DELETE` khi dừng.
  - Báo lỗi khi `failed`/`closed`, hoặc `disconnected` quá 5s.
- **`hlsDriver.ts`**: tải `hls.js/light` khi cần (dynamic import); `Hls.isSupported()` thì hls.js (`liveSyncDurationCount: 2`), không thì gán `video.src` (HLS native của TV/Safari). **Tự bắt kịp** (25/12, `catchUp.ts`): đo bằng luồng thử nghẽn 7 giây, WebRTC tự về trễ gần 0 còn hls.js chậm thêm 6,6 giây và giữ mãi; nay chậm hơn mức thường (2 đoạn = 4 giây) từ 3 giây mà đã tải sẵn đủ 3 lần đo liền thì nhảy tới, cách nhau ít nhất 30 giây. So với độ dài đoạn hình, **không** so với `hls.targetLatency` (hls.js tự nới số đó sau mỗi lần khựng). Không áp dụng cho người xem từ xa và HLS có sẵn của TV. Manifest 404 = chưa phát. Người xem từ xa không nối thẳng được dùng `REMOTE_LIVE` (đứng sau 5 giây, tụt quá 15 giây thì nhảy tới; trễ 6–8 giây): bản đứng sau 3 giây + phát nhanh 10% bị giật thật (tối 24/12), đừng hạ lại.
- **`usePlayer.ts`** (state `idle|connecting|playing|offline|error|unsupported`):
  - Có WebRTC thì dùng WHEP. WHEP lỗi thật (HTTP khác 404, ICE/kết nối hỏng, hình đứng) **2 lần liền** thì chuyển HLS. Mất mạng chốc lát (`fetch` lỗi, `WhepNetworkError` → `'network'`) **không tính**. Bị chuyển sang HLS thì 60 giây sau thử lại WebRTC, lần sau 5 phút, bị chuyển 3 lần thì ở HLS tới khi tải lại trang (`lib/player/fallbackPolicy.ts`, 20/12: TV ở HLS trễ ~5 giây gây vọng tiếng với loa trong phòng). `?mode=hls` ép HLS, không thử lại WebRTC.
  - **Có tiếng mà màn hình đen** (TV LG 65UP7550PTC, 22/12; `lib/player/playRoute.ts`): trình duyệt không giải mã được H264 qua WebRTC thì MediaMTX chỉ gửi tiếng, `currentTime` vẫn chạy. `whepDriver` thấy phiên không có luồng hình → `'no-picture'` ngay; `watchPlayback` chỉ coi là đang phát khi `videoWidth > 0`, có tiếng 6 giây mà không có hình thì báo `'late-picture'` (có thể chỉ do wifi yếu: đổi tạm sang HLS, sau thử lại WebRTC). `'no-picture'` thì đổi WebRTC → HLS (hls.js) → HLS có sẵn của TV, **không quay lại WebRTC**, và ra hình được thì TV nhớ cách đó (`localStorage livestream.route`). TV LG tới Chrome 87 vào thẳng HLS. `?mode=webrtc` / `?mode=hls` ép để thử.
  - **Hình đứng mà tiếng vẫn chạy** (TV TCL đêm lễ 24/12, tái hiện được bằng luồng ngừng gửi hình): `currentTime` vẫn chạy, máy vẫn báo `playing` + `weak`. `watchPlayback` đếm `totalVideoFrames`, 8 giây không thêm khung nào thì báo `'frozen'` → nối lại; lần 2 trong buổi → HLS tới khi tải lại trang. Chrome dưới 80 dùng tên cũ `webkitDecodedFrameCount` (25/12); trình duyệt không đếm được khung hình thì bỏ qua.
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
- Event: `StreamStateChanged`, `CurrentProgramSceneChanged`, `SceneListChanged`. OBS đang tự nối lại luồng thì báo `OBS_WEBSOCKET_OUTPUT_RECONNECTING` kèm `outputActive: false`: vẫn là đang phát (sửa 24/12).
- `GetStats` (OBS 33): `outputSkippedFrames` = nén không kịp (OBS nhìn vẫn mượt, TV giật), `renderSkippedFrames` = vẽ không kịp. Camera USB `dshow_input`: `res_type` 1 = tự chọn cỡ, `frame_interval` tính bằng 100 ns (-1 = theo OBS, mặc định; 0 = cao nhất; 333333 = 30 hình/giây).
- **Gọi thử với bản OBS đã cài để xác nhận tên.**
- Cảnh có tên bắt đầu bằng `_` là cảnh phụ, **ẩn khỏi** nút chọn cảnh.
- **OBS bị tắt ngang** (cúp điện, buộc tắt) thì lần mở sau hiện hộp "Safe Mode" và đứng chờ người bấm; OBS 33 bỏ qua `--disable-shutdown-check`. Trước khi mở OBS phải xoá file rỗng `%APPDATA%\obs-studio\.sentinel\run_*` (`lib/obsCrashMark.ts`, `Clear-ObsCrashMark`; 23/12).
- Mở OBS: `spawn(OBS_PATH, ['--disable-shutdown-check','--minimize-to-tray'], {cwd: dirname(OBS_PATH), detached: true})`. OBS phải chạy với cwd là thư mục chứa exe.

- **Thử lệnh OBS mà không đụng OBS đang mở:** chép `C:\Program Files\obs-studio` ra thư mục tạm, ghi `config/obs-studio/plugin_config/obs-websocket/config.json` với cổng khác, chạy `obs64.exe --portable --multi --minimize-to-tray`.
- **Kiểu "Máy này"** (25/12, `obsScreen.ts` · `localSlides.ts`): Display Capture `monitor_capture` tên `_Màn hình máy chiếu (tự động)` nằm trong cảnh phụ `_HDMI hình (tự động)`, dùng chung lớp với dây HDMI. Danh sách màn hình hỏi qua `GetInputPropertiesListPropertyItems` (`monitor_id`), màn hình chính luôn ở toạ độ `0,0`. Bật / tắt theo lúc trình chiếu bằng `obsHdmi.show` (~10 ms), không dựng lại cả lớp. `RemoveScene` của OBS mất khoảng 1 giây mới biến khỏi `GetSceneList`.
- **"Máy này" khi máy có 1 màn hình** (Daniel chốt 26/12 "đừng để đứng hoặc đen", `obsWindow.ts`): Window Capture WGC (`method` 2, `priority` 1 = đúng tiêu đề) tên `_Cửa sổ trình chiếu (tự động)`, thay chỗ Display Capture trong cùng cảnh phụ; Display Capture vẫn giữ (ẩn) để hỏi danh sách màn hình. Đo với OBS 33.0.3 + PowerPoint 16 + FreeShow 1.6.8 thật, cửa sổ chiếu bị che 100%:
  - Bị che: hình, hiệu ứng, video vẫn chạy đều. **Bị thu nhỏ: mất hình** → `man-hinh-chieu.ps1` (`Hold`) cho hiện lại nằm sau cùng, không giành bàn phím (mất 0–0,06 giây). FreeShow để "Always on top" thì bỏ kiểu đó, không là che kín màn hình duy nhất.
  - Thoát rồi chiếu lại: cùng tiêu đề nhưng cửa sổ mới (`handle` khác) → `SetInputSettings` lại để OBS tìm ngay (0,28 giây so với 0,56).
  - **PowerPoint trả lời chậm** khi slide có hiệu ứng lặp mãi (tới 3,4 giây; slide thường 3 ms, có video 0,27 giây): `doc-powerpoint.ps1` nhìn cửa sổ ở luồng riêng, không chờ PowerPoint; `busy` + có cửa sổ chiếu thì cho lên hình luôn.
  - **FreeShow từ chối mở cửa sổ chiếu** khi cửa sổ chính của nó che hơn nửa màn hình đó ("Could not show output window on current display"). Cửa sổ chiếu đặt NGOÀI mọi màn hình (`bounds.x` 10000, `screen` trống) thì mở luôn, WGC vẫn quay đều (đo 54/54 ảnh khác nhau, không đen), và cắm máy chiếu vào thì FreeShow tự đưa sang màn hình thứ 2 (theo mã nguồn: chỉ khi có đúng 1 cửa sổ chiếu và 2 màn hình). Nút [Chỉnh giúp FreeShow] làm việc đó (`freeshowSetup.ts` + `freeshowSettings.ts`): đóng FreeShow, sửa `%APPDATA%\freeshow\settings.json` (giữ bản cũ ở `data/sao-luu-freeshow`), mở lại. Phải đóng trước vì FreeShow ghi đè file lúc thoát.
  - **Nút đó bật luôn API** (Daniel yêu cầu 26/12): `serverData.companion.enabled = true`, FreeShow mở lại thì tự mở cổng 5505 / 5506 (đo thật: 7,4 giây sau khi bấm; thoát ra vẫn giữ). Biết API đang bật hay tắt thì **thử nối cổng 5506**, đừng tin file: bật / tắt trong FreeShow chỉ được ghi lúc thoát.
  - `MonitorFromWindow` trả rỗng với cửa sổ ngoài màn hình (vd ở chỗ máy chiếu vừa rút, x = 1920): `man-hinh-chieu.ps1` tính là ở màn hình chính + `off`. Trước chiều 26/12 bị bỏ sót nên FreeShow chiếu mà live không có hình.
  - Bấm Ctrl + O trong ~3 giây đầu sau khi FreeShow mở thì lần bấm đó bị mất (nó đang dựng lại cửa sổ chiếu).
  - **Bảng slide** (26/12, `slideDeck.ts` → `freeshow/freeshowDeck.ts` · `powerpointDeck.ts`): FreeShow qua API 5506 (`get_shows`, `get_show` đọc bằng `readCurrentSlide`, `index_select_slide` đếm từ 1, `toggle_output_windows`); **không dùng `get_slide_thumbnail`**: 6,6 giây / ảnh, FreeShow mở cửa sổ ẩn để vẽ. PowerPoint: hỏi – trả lời với `doc-powerpoint.ps1` (`readerAsks.ts`, dòng JSON có `ask`), hàm ở `scripts/lib/bang-slide.ps1`; ảnh ~50–80 ms, đang chiếu slide có hiệu ứng lặp mãi thì tới 5 giây nên server giữ ảnh lại và lệnh chiếu được chen trước ảnh.
  - Bấm chiếu PowerPoint từ thẻ trên máy 1 màn hình: `BringPowerPoint` cho cửa sổ chiếu xuống dưới (người bấm đang ở Live Nhà Thờ), rồi canh 10 giây cho FreeShow nằm dưới PowerPoint, vì PowerPoint bận thì vài giây sau mới chịu đổi chỗ. Bấm F5 trong PowerPoint thì không đụng tới.
  - **Thử FreeShow thì đổi `ports.companion` sang cổng khác** (vd 5605/5606) + `--user-data-dir` riêng: FreeShow của Daniel có thể đang bật API ở 5506, gọi nhầm là sửa bài hát thật (đã xảy ra 26/12).
- **Ảnh / video thêm vào live** (Daniel chốt 26/12, `services/media/`): `ffmpeg_source` / `image_source`, tạo ở dạng ẩn rồi `obsSources.showName` chiếu luôn nếu chưa phát sóng (Daniel chốt 26/12 chiều); đang phát thì để ẩn, chờ [Chiếu ngay]. Gỡ khi đang chiếu: `obsSources.leave` cho nguồn trước hiện lại rồi mới `RemoveInput` (thử với OBS thật: 0 khung hình đen). Hết video đứng ở hình cuối (`clear_on_media_end: false`), bấm lại là chạy từ đầu (`restart_on_activate`), đổi `looping` giữa chừng không chạy lại. **Đổi sang video không được loé đen:** OBS báo `PLAYING` sớm hơn khung hình đầu, nên `beforeShow` dừng video, chờ `sourceWidth` về 0, cho hiện, chờ `sourceWidth` > 0 rồi mới ẩn nguồn cũ (thử 32 lần không loé). OBS không tự xoay video điện thoại quay dọc: đọc góc bằng `ffmpeg -i` (ngược chiều với OBS). Video nặng thì làm thêm bản nhẹ (29/12, obs-nguon-hinh.md).
- **Zoom nguồn** (25/12, `sourceZoom.ts`): cắt mép (`cropLeft`…) chứ không phóng khung, nên hình không tràn khỏi chỗ cũ. Chạy 8 khung hình bằng `obs.batch` khi nguồn đang hiện.

## Restream (ffmpeg) — `server/src/services/restreamService.ts`
`ffmpeg -hide_banner -loglevel warning -rtsp_transport tcp -i rtsp://127.0.0.1:8554/live-aac -c copy -f flv <URL>`.
- Sống quá 5 giây thì coi là `running`.
- Thoát ngoài ý muốn mà vẫn muốn phát thì chuyển `retrying`, chạy lại sau 3s.
- Dừng: ghi `q` vào stdin, 3s chưa thoát thì `kill()`. stdin luôn có listener `'error'` (ffmpeg vừa chết thì ghi `q` gây EPIPE, không bắt là sập cả server).
- **Che stream key** trước khi log hoặc đưa lỗi lên UI.
