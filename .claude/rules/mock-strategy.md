---
paths:
  - "web/src/services/**"
  - "web/src/mocks/**"
---
# Mock strategy: dữ liệu giả cho UI (T1) → service thật (T3–T9)

Mục đích: Daniel **duyệt UI trước** bằng dữ liệu giả, sau đó mới nối logic thật mà không phải sửa component.

## Điểm switch duy nhất

`web/src/services/serviceFactory.ts`:
```typescript
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'
export const viewerService: ViewerService = USE_MOCK ? mockViewerService : realViewerService
export const controlService: ControlService = USE_MOCK ? mockControlService : realControlService
export const deviceService: DeviceService = USE_MOCK ? mockDeviceService : realDeviceService
```
- `web/.env.development`: `VITE_USE_MOCK=true` (giai đoạn làm UI).
- `web/.env.production`: `VITE_USE_MOCK=false` (bản build cho máy nhà thờ **luôn** dùng thật).
- Dev với server thật: tạo `web/.env.development.local` chứa `VITE_USE_MOCK=false` (gitignore sẵn theo mẫu `*.local`).
- Trước khi có service thật (T1), `real*Service` có thể là stub `throw new Error('Chưa nối server')`, nhưng phải đúng interface.

## Quy tắc
- **Interface** đặt trong `web/src/services/types.ts`. **Type dữ liệu** lấy từ `shared/protocol.ts`, không định nghĩa lại.
- Mock và real **cùng chữ ký hàm** (cùng interface). Component/hook **chỉ import từ `serviceFactory`**, không import `mock*`/`real*` trực tiếp.
- Mock giả lập trễ **~300ms** (helper `delay(ms)`), giữ trạng thái **trong bộ nhớ**, **ID tĩnh** (không random) để dễ debug.
- Hàm kiểu `subscribe(cb)`/`subscribeDashboard(cb)` trả về hàm `unsubscribe`. Mock tự đẩy dữ liệu bằng `setInterval`, và phải dọn interval khi hết người nghe.
- Lỗi của mock dùng đúng dạng lỗi của real (vd `{ok:false, reason:'wrong-pin', message}`), để UI xử lý lỗi một lần cho cả hai.

## Interface (nguồn thật: `web/src/services/types.ts`)
- `ViewerService.connect(hello, onMessage)` → `ViewerConnection {reportStatus(playback, state), close()}`. `onMessage` nhận `state` / `stream:status` / `ticker:show` / `ticker:hide` / `player:restart`.
- `ControlService`: `resume()`, `login({pin?, deviceName})`, `logout()`, `kickController(sessionId)`, `subscribeDashboard(onData, onRevoked)`, `startStream()`, `stopStream()`, `setScene(name)`, `launchObs()`, `showTicker(text, repeat)`, `hideTicker()`, `startRestream(target)`, `stopRestream(target)`, `restartTvs()`, `shutdownSystem()`, `windowClosing()`, `getSettings()`, `saveSettings(patch)`, `addTickerPreset(text)`, `removeTickerPreset(id)`, `selectProjector(id)`, `updateProjector(id, patch)`, `removeProjector(id)`, `scanFreeshow()`, `setAudio(name, patch)`, `addCamera()`, `removeCamera(id)`, `watchStudio(onMessage)`, `addLyricsToObs()`, `showSource(id)`, `rotateSource(id, degrees)`, `limitCamera(id, max)`, `openLiveChrome()` (→ `{source: 'added'|'existing'|'no-obs', scene}`), `lightenCameras()`, `watchObsPreview(onFrame, onRefused)`, `uploadStandbyImage(blob)`, `removeStandbyImage()`, `uploadStandbyVideo(blob)`, `uploadStandbyLogo(blob)`, `removeStandbyLogo()`, `setSlideSource(source)`, `updateHdmi(patch)`.
  - `login`/`resume` trả `LoginResult` (không throw): `{ok:true, isMainPc, deviceName, sessionId}` hoặc `{ok:false, reason:'pin-required'|'wrong-pin'|'too-many'|'error', message}`.
  - Các hàm còn lại lỗi thì `throw new ServiceError('<câu tiếng Việt cho người vận hành>')`; UI hiện thẳng câu đó bằng toast.
- `OverlayService`: `subscribeCameraRotation(cameraPath, onRotation)` (trang `/xem-camera/<đường>`) và `subscribeDisplay(onDisplay)` (trang `/loi-bai-hat`). Mock của `subscribeDisplay`: tựa đề → lời 2 dòng → cửa sổ nhỏ → toàn màn hình → trống, 4 giây/lần; `?che-do=tua-de|loi|goc|full` đứng yên 1 chế độ.
- Mock trang điều khiển tách nhiều file: `mockStore.ts` (dashboard trong bộ nhớ) · `mockControlService.ts` · `mockControlFeatures.ts` (Cài đặt, câu có sẵn, cho thoát) · `mockProjectors.ts` (thiết bị trình chiếu) · `mockStudio.ts` (bàn âm thanh, chuyển cảnh, điện thoại làm camera) · `mockObsSources.ts` (nguồn trong cảnh + nút Mở Chrome cho live) · `mockPreview.ts` (hình xem trước) · `mockStandby.ts` (màn chờ).
- `DeviceService.report(report)`.

## Tình huống giả lập qua URL (chỉ khi mock)
`/dieu-khien?pin=1` (giả làm máy khác → phải nhập PIN; thử `1111` = sai PIN), `?internet=down` hoặc `?internet=slow`, `?empty=1` (chưa có thiết bị nào xem), `?fb=none` (Facebook chưa có stream key), `?lyrics=none` (chưa có máy trình chiếu nào, OBS chưa có lớp trình chiếu). Gộp được: `?pin=1&obs=off`.

Báo mất kết nối / kết nối kém (18/12; chữ đỏ = Mất kết nối, vàng = Kết nối kém, kèm việc cần làm; mọi thứ ổn thì không hiện gì). Gộp được với các tham số khác:
- `?camera=4k`: "Điện thoại 1" đang gửi 4K (nút nguồn ghi "4K · 30 hình/giây", "Dùng nhiều wifi", hàng Độ nét tối đa). `?lyrics=slow`: dòng vàng "Lời bài hát đang về chậm"; gộp `&camera=4k` thì lý do là điện thoại + nút giảm (24/12).
- `/xem-camera/cam1?xoay=90`: xoay đứng yên 1 góc.
- `?camera=lost|weak`: thêm điện thoại "Điện thoại 1" (nguồn "Điện thoại 1 (camera)" đang ẩn trong "Nguồn trong cảnh", từ 22/12 không còn ô cảnh riêng): `lost` → nút nguồn + hộp camera hiện đỏ "Ngừng kết nối"; `weak` → vàng "Mạng yếu".
- `?stream=lag`: bấm BẮT ĐẦU PHÁT xong có dòng vàng "Hình đang giật" + nút [Giảm camera xuống 30]; bấm xong thì hết.
- `?stream=weak`: bấm BẮT ĐẦU PHÁT xong có dòng vàng "Kết nối kém" dưới khung hình live (thẻ Xem live, tab Phát sóng trên điện thoại). Dòng đỏ "Mất kết nối" của luồng thì dùng `?obs=nosignal` (hiện sau 12 giây).
- `?lyrics=offline`: máy đang lên hình (FreeShow) mất kết nối. `?lyrics=noimage`: FreeShow ở Cửa sổ nhỏ nhưng chưa gửi ảnh slide, sau 4 giây hiện dòng vàng kèm cách làm.
- `?slide=local|onescreen|freeshow|both|idle` (25/12): vào thẳng kiểu "Máy này": PowerPoint đang chiếu (bấm ô slide hoặc phím ← → đổi slide) · máy chỉ có 1 màn hình (slide vẫn lên live) · FreeShow chưa bật API, khung có nút [Chỉnh giúp FreeShow], bấm xong khoảng 6 giây là có bảng slide (`mockSlideDeck.ts`) · đang mở FreeShow và nó đang chiếu · chưa mở phần mềm nào. Trừ `freeshow` và `both`, FreeShow coi như đang tắt: phần mềm tự chiếu. Thêm `&obs=off&openobs=0` để xem khung Xem live lúc chưa mở OBS.
- `?media=used` (26/12): 5 ảnh / video của buổi trước ở mục Đã dùng. Bấm [Ảnh / video] chọn file nào cũng được (`mockMedia.ts`): "gửi" khoảng 1 giây, video giả dài 12 giây để thấy lúc hết.
- `?obs=off&openobs=0` (29/12): Cài đặt đang tắt "Tự mở OBS": khung Xem live vẽ slide / ảnh / video không cần OBS. Thêm `&slide=local` để có PowerPoint đang chiếu. File chọn ở [Ảnh / video] hiện hình thật. [MỞ OBS VÀ PHÁT] → 3 giây sau tự phát (`mockObsStart.ts`). Tình huống URL nằm ở `mocks/scenario.ts`.
- `?audio=lost`: sau 8 giây nguồn "Bàn mixer" ngưng báo mức tiếng, sau thêm 5 giây hiện đỏ "Mất kết nối" (bấm nút loa của thẻ Xem live để xem).
- `?update=latest` (Cài đặt báo đã là bản mới nhất) · `?update=offline` (không hỏi được GitHub). Mặc định có 3 thay đổi mới; bấm cập nhật thì "server" tắt 4 giây rồi bật lại bản mới (`mockUpdateService.ts`).
- `?server=lost`: từ giây thứ 5 máy chính im, khoảng 7 giây sau hiện dải đỏ "Phần mềm live không trả lời" (24/12).
- `?restream=retrying`: Facebook đang thử lại (đỏ), YouTube đang phát. Thêm `&internet=slow` hoặc `&internet=down` để thấy dòng vàng/đỏ của YouTube.
- `?viewer=weak`: Tầng 3 và Ngoài trời "Kết nối kém". `?viewer=lost`: thêm "Tầng 5" vừa mất kết nối (mock bỏ sau 60 giây như server).

Trang trí theo mùa (chạy cả ở bản thật): `?season=christmas` (tuyết, ngôi sao) hoặc `?season=normal` (nền trơn, hình nhà thờ). Không có thì tính theo ngày (1/12 → 6/1 là mùa Giáng sinh).

Kết nối OBS và máy chủ hình:
- `?obs=missing` (máy chưa cài OBS) · `?obs=hung` (OBS treo, có [Mở lại OBS]) · `?power=heavy` (máy quá tải) · `?style=light` (máy yếu, PowerPoint chiếu bằng ảnh; chọn bài "Rung chuông vàng" để thấy hộp hỏi game) (1/1/2027).
- `?vote=20`: cuộc bầu cử giả có 20 người (mặc định 4), thử chia cột (2/1/2027).
- `?obs=off`: OBS chưa mở. Bấm [Mở OBS] → "Đang mở OBS…" 3 giây → sẵn sàng.
- `?obs=starting`: vào trang lúc OBS đang mở dở, 5 giây sau sẵn sàng.
- `?obs=error`: OBS mở nhưng không nối được ("Sai mật khẩu kết nối OBS."). [Thử kết nối lại] → đang mở → sẵn sàng.
- `?obs=nosignal`: bấm BẮT ĐẦU PHÁT thì OBS phát nhưng máy chủ không nhận được hình; sau 12 giây trang báo lỗi.
- `?obs=noscene`: OBS chưa có cảnh nào.
- `?mediamtx=down`: máy chủ hình (MediaMTX) không chạy; nút BẮT ĐẦU PHÁT bị khoá.

## Dữ liệu giả (`web/src/mocks/`)
- `lanUrl = 'http://192.168.1.10'`, `internet = 'ok'`.
- **Đăng nhập:**
  - Máy chính (`location.hostname` là `localhost`/`127.0.0.1`) vào thẳng, không cần PIN.
  - Mock **không chứa PIN thật** (repo công khai): mọi PIN 4–8 chữ số đều đúng, trừ PIN đặc biệt dưới đây.
  - PIN `1111` giả lập sai PIN: lỗi 401.
- **OBS:** cảnh `Màn chờ`, `Camera 1`, `Camera 2`; ban đầu `status: 'ready', streaming: false`, `stream.mediamtxUp: true`. `startStream()` → `streaming: true`, 1 giây sau `stream.online: true`. `stopStream()` làm ngược lại. `launchObs()` → `status: 'starting'` → 3 giây sau `'ready'`.
- **Dashboard:** đẩy mỗi 2 giây; bitrate dao động 3.200–3.800 kbps khi đang phát.
- **Restream:** Facebook `configured: true`, YouTube `configured: true`. `start` → `starting` → 2 giây sau `running` (`since` = lúc đó). `stop` → `stopped`.
- **Thiết bị** (`dashboardMock.ts`, ID tĩnh):
  - 5 thiết bị `state: 'playing'`: Tầng 1 (Samsung TV, webrtc), Tầng 2 (Laptop, webrtc), Tầng 3 (LG TV, hls), Ngoài trời (Android TV, webrtc), "Điện thoại kiểm tra" (điện thoại, webrtc, `variant: 'low'` = bản nhẹ 480p, 22/12: thẻ ghi "· Bản nhẹ").
  - 1 thiết bị `state: 'connecting'` (Tầng 4, Samsung TV), dùng để kiểm tra rằng "Thiết bị xem live" **chỉ** hiện máy đang xem.
  - `quality`: 4 máy đang xem là `good`, máy đang kết nối là `null`. `viewersLost` ban đầu rỗng; `stream.weak` ban đầu `false`; điện thoại làm camera mới thêm có `signal: 'idle'`, 3 giây sau `'ok'`.
- **Chữ chạy:** ban đầu `null`. Câu có sẵn = 3 câu mặc định `DEFAULT_TICKER_PRESETS` (`shared/settings.ts`, giống server). `tickerPresets.ts` (5 câu) chỉ còn dùng cho chữ chạy mẫu trên trang TV.
- **Máy điều khiển:** máy này + "Điện thoại Android" (để thử "Cho thoát" trên máy chính).
- **Thiết bị trình chiếu** (`lyricsMock.ts`, slide tự viết): máy FreeShow "LAPTOP-LOI" chiếu bài hát (slide 1 là tựa đề), đang lên hình, chế độ Tắt · laptop PowerPoint "MAY-CHIEU" chiếu chương trình (home, "Cầu Nguyện"…), nhớ chế độ Cửa sổ nhỏ · 1 máy PowerPoint đã mất liên lạc (để thử nút gỡ). Cả 2 máy đổi slide mỗi 5 giây.
- **Bàn âm thanh + điện thoại làm camera** (`studioMock.ts` + `mockStudio.ts`; tab Phòng phát đã bỏ 22/12): bàn âm thanh "Bàn mixer" (-3 dB, có tiếng) + "Nhạc nền" (-12 dB, đang tắt) trong nút loa (chuyển hình Mờ dần nằm trong Cài đặt); mức tiếng giả 8 lần/giây theo hàm sin (có lúc gần đỏ). OBS chưa sẵn sàng thì bàn trống, bấm [Mở OBS] xong thì có. [Thêm điện thoại] → "Điện thoại N" (link `https://192.168.1.10:8443/camera/mock-dtN`), thêm nguồn "Điện thoại N (camera)" (đang ẩn, ID tĩnh 30+N) lên đầu "Nguồn trong cảnh", 3 giây sau "Đang gửi hình". Xoá khi nguồn đó đang hiện → lỗi "đang lên sóng".
- **Nguồn trong cảnh** (`sourcesMock.ts`, 21/12): cảnh nào cũng có 3 nguồn giống OBS máy Daniel: Image Slide Show (ảnh) · Window Capture (cửa sổ) · Video Capture Device (camera, đang hiện). Bấm 1 nguồn → chỉ nguồn đó hiện. [Mở Chrome cho live] chờ ~300 ms rồi thêm nguồn "Chrome cho live" (đang ẩn, ID 20) lên đầu danh sách (bấm lần 2 → `existing`; OBS chưa sẵn sàng → `no-obs`).
- **Xem trước OBS** (22/12, `mockObsSources.watchObsPreview` + `mockPreview.ts`): chưa phát + OBS sẵn sàng thì khung Xem live hiện hình giả vẽ bằng canvas (tên cảnh + giờ + vạch chạy ngang để thấy có mượt không) với nhãn "XEM TRƯỚC · CHƯA PHÁT".
- **Xem từ xa** (24/12, `mockRemoteView.ts`): [Bật link] → 2 giây sau có link giả + 2 người đang xem (1 mạng yếu), 3 giây nữa có thêm "Cô Hoa" (đang bật duyệt thì nằm ở khung chờ). Trang `/xem/abc`: vào thẳng; `?duyet=1` thì chờ 3 giây, mật khẩu bất kỳ vào thẳng (`1111` = sai); không có hình thật.
- **Màn chờ TV** (22/12, `mockStandby.ts`): ảnh, video, logo giữ trong trình duyệt (`blob:`); video giả lập ~2 giây chuyển đổi (`standby.job`). Kiểu chữ đi qua `saveSettings({standby})`. Dashboard giả bắt đầu bằng `MOCK_STANDBY`.
- **HDMI** (`sourcesMock.ts` + `mockProjectors.ts`, 21/12): bắt đầu ở "Mạng nội bộ"; nguồn OBS chọn được: Video Capture Device, Video Capture Device 2, Window Capture, Image Slide Show. Lời tự động lấy lời từ máy đang chọn như kiểu mạng.
- **Trang TV:** `MockStatePanel` (chỉ hiện khi `USE_MOCK`, sau khi bấm XEM LIVE; ẩn bằng `?clean=1`; bấm tiêu đề để thu gọn, điện thoại dọc thì thu gọn sẵn) có các nút chuyển trạng thái: Màn nhập tên / Đang kết nối / Đang phát / Màn chờ / Không hỗ trợ / Hiện chữ chạy mẫu.
- **Số đo "Kiểm tra nhanh"** (điện thoại dọc): `mockDriver` gửi `onStats` mỗi 300ms, hình Tốt, mạng Tốt, mức tiếng lên xuống như người đang nói (hàm sin, không random).

## Checklist chuyển mock → thật (mỗi service)
1. Viết `real*Service` gọi REST/WS theo `ws-protocol.md`, đúng interface.
2. Chạy `npm run dev:server` + tạo `web/.env.development.local` `VITE_USE_MOCK=false`, rồi thử từng nút.
3. `npm run build` vẫn pass. Bản production luôn `VITE_USE_MOCK=false`.
4. Không xoá mock: giữ lại để làm demo/duyệt UI sau này.
