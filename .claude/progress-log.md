# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-20 (rạng sáng) — Sửa lỗi sau buổi thử ở nhà thờ: FreeShow dây/wifi, chữ chạy, thẻ Màn chờ

**Đã hoàn thành:**
- Daniel thử 19/12 tối (ảnh trong `Business/temp`, không commit): máy chính 192.168.1.105, FreeShow wifi 192.168.1.99 có lúc "Mất kết nối" + đổi slide chậm > 10 giây; FreeShow cắm dây không hiện; chữ chạy giật, chạy 3–5 lần "không có gì xảy ra".
- Dò FreeShow: `lanCandidates(localIps, neighbors)` (mọi card mạng + `arp -a`), `localIpv4s` trong `lanAddress.ts`.
- `freeshowHeartbeat.ts` (LAYOUTS mỗi 4 giây, im → disconnect/connect), `freeshowBurst.ts` (ảnh theo đợt 2,5 giây), tách `freeshowFrames.ts` + `freeshowMessages.ts` cho file ≤ 200 dòng.
- `TickerOverlay` chạy lại chỉ khi đổi `ticker.id` (trước phụ thuộc cả object: dashboard 2 giây/lần và `state` khi đổi màn chờ làm chữ chạy lại từ đầu). `tickerDurationMs` ước lượng dư (300 ms/ký tự + 12 giây mỗi lượt + 3 giây).
- `StandbyCard` + `dashboard.standbyText`; bỏ ô màn chờ khỏi `SettingsDialog`/`settingsDraft`.
- Build/test (289)/lint pass. Thẻ Màn chờ thử trên dữ liệu giả (ảnh chụp, lưu được).

**Trạng thái hiện tại từng phần:**
- Chưa thử với FreeShow thật: nguyên nhân máy dây có thể là Windows Firewall (mạng dây = Public) chứ không phải dải IP; khi đó cách dò mới vẫn không thấy.
- Nhận ảnh theo đợt: nếu FreeShow (bật tăng tốc phần cứng) tạo/huỷ bề mặt chụp mỗi lần đăng ký thì có thể nháy máy chiếu: cần xem.

**Bước tiếp theo (session sau nên làm gì):**
- Daniel thử lại ở nhà thờ theo checklist T18; máy dây vẫn không hiện thì xem `ipconfig` máy đó + Firewall cho FreeShow ở mạng Public.

**Quyết định quan trọng & lý do:**
- Không tách ảnh sang kết nối thứ 2: giảm lượng ảnh từ gốc đơn giản hơn và cũng hết nghẽn wifi.

### 2026-12-19 (chiều) — Sửa biểu tượng Desktop, bỏ biểu tượng CẬP NHẬT, 2 PDF hướng dẫn có ảnh

**Đã hoàn thành:**
- Daniel báo: cài mới từ GitHub chỉ thấy biểu tượng trong C:\LiveStream, Desktop không có dù cửa sổ báo đã tạo. Nguyên nhân khả dĩ: bộ cài (Admin) chỉ ghi Desktop chung. `tao-bieu-tuong.ps1` giờ ghi Desktop của chủ `explorer.exe` (đọc `HKU\<SID>\...\Shell Folders`), làm mới Desktop (SHChangeNotify), kiểm lại, xoá .lnk cũ của bộ cài ở Desktop chung (chỉ file trỏ vào `scripts\`), không còn tạo CẬP NHẬT PHẦN MỀM (Daniel duyệt).
- Bộ cài: dòng Bước 8 ghi 2 nơi, Việc tiếp theo nhắc thư mục dự phòng (Daniel chọn). Câu lỗi cập nhật trỏ `scripts\Cap-nhat.cmd`.
- `docs/pdf/` 2 PDF có ảnh (OBS Settings/Properties chụp bằng UI Automation rồi Cancel; FreeShow; web dữ liệu giả). FreeShow 1.6.8 ghi **New layout** (không phải New stage): đã sửa .md.

**Trạng thái hiện tại từng phần:**
- Build/test (281)/lint pass. Script parse 0 lỗi; thử `tao-bieu-tuong.ps1 -Desktop <thư mục tạm>` + dò Desktop người dùng (OneDrive) đúng. Chưa chạy bộ cài trọn trên máy sạch.

**Bước tiếp theo (session sau nên làm gì):**
- Daniel cài lại bằng Cai-dat.cmd → kiểm biểu tượng Desktop. Thử thật cập nhật trên web, BẬT khi OBS đang mở.

### 2026-12-19 (trưa) — Cập nhật từ trang điều khiển, tự dọn tiến trình khi Bật/Cập nhật, hướng dẫn mới

**Đã hoàn thành:**
- Daniel chốt qua hộp câu hỏi: mục Cập nhật có kiểm bản mới; luôn đóng OBS rồi mở lại; mẫu hướng dẫn ✓/⚠ + link tải OBS/FreeShow chính thức + mô tả Disable hardware acceleration; viết lại 2 file, gộp OBS.
- Server: `services/updateService.ts` (+ test), `lib/updater.ts` (git + mở `cap-nhat.ps1 -TuWeb` qua `cmd /c start`), `GET/POST /api/update`, `/api/status` có `version`.
- Web: `settings/UpdateSection.tsx`, `UpdatingScreen.tsx`, `realUpdateService`/`mockUpdateService` (`?update=latest|offline`), toast "Đã cập nhật xong" sau khi tải lại.
- Script: `lib/don-tien-trinh.ps1` (`Clear-LiveProcesses`, `Stop-Obs`, `Test-LiveStreaming`), `bat-he-thong-live.ps1 -KhongMoTrang`, `cap-nhat.ps1 -TuWeb`, `tao-bieu-tuong.ps1` thêm biểu tượng trong thư mục phần mềm.
- Docs: HUONG-DAN-CAI-DAT, HUONG-DAN-SU-DUNG viết lại; README hướng dẫn nhanh; OBS-HUONG-DAN.md xoá (đã gộp). Merge dev → main theo yêu cầu Daniel.

**Trạng thái hiện tại từng phần:**
- Build/test (281)/lint pass. Luồng cập nhật thử trên dữ liệu giả (ảnh chụp). Hàm dọn tiến trình chỉ thử phần đọc (máy dev đang chạy OBS + hệ thống live), chưa thử phần tắt.

**Bước tiếp theo (session sau nên làm gì):**
- Thử thật trên máy nhà thờ: BẬT khi OBS đang mở; cập nhật trên web khi main có commit mới.

**Quyết định quan trọng & lý do:**
- Cửa sổ cập nhật mở qua `cmd /c start` để không là tiến trình con của server (stop-all dùng taskkill /T sẽ tắt nhầm).
- Trang web biết cập nhật xong khi `/api/status` tắt rồi trả lời lại (phiên điều khiển mất sau khi server bật lại nên không dùng API cần token).

## 20/12/2026: tắt hộp "Translate page"
- `web/index.html`: `translate="no"` + `<meta name="google" content="notranslate">` để Edge/Chrome không hỏi dịch trang tiếng Việt.

## 20/12/2026: FreeShow máy chính không lên live
- Nguyên nhân: máy lên hình vẫn là FreeShow trên laptop (đã tắt), FreeShow máy chính nối được nhưng không tự được chọn (quy tắc cũ chỉ tự chọn khi bảng có đúng 1 máy).
- Sửa lyricsService: máy lên hình chưa chọn hoặc đã mất nối và máy vừa nối là máy duy nhất đang nối thì tự lên hình. 2 máy cùng nối vẫn để người điều khiển chọn. +2 test.


## 20/12/2026 (sáng): FreeShow báo "Output screen capture", slide không lên live, rà code 3 mảng
- FreeShow: đọc mã nguồn FreeShow 1.6.8 (app.asar) → toast hiện mỗi lần `STREAM_SUBSCRIBE` mới. Đổi sang `OUTPUT_FRAME` (chụp 1 ảnh PNG, ~0,5 giây, không toast): `freeshowSnapshot.ts` + `freeshowImages.ts` (cách cũ `freeshowBurst` làm dự phòng khi 2 lần không trả lời). Heartbeat chờ thêm tối đa 2 lượt khi đang tải ảnh lớn. Ảnh slide trả `image/png` khi là PNG. Đã chạy thật với FreeShow trên máy dev (192.168.1.25).
- Slide không lên live: máy chính (laptop 192.168.1.27) vẫn gửi slide đúng (đã nghe WS overlay + tải ảnh), OBS thiếu lớp trình chiếu. `obsOverlay.refresh(scenes)` kiểm mọi cảnh, gọi lại khi danh sách cảnh đổi.
- 3 agent rà code (âm thanh, trình chiếu, camera) → Daniel chọn fix 12 bug (xem T19 trong kế hoạch). 2 agent sửa camera + âm thanh, tôi sửa trình chiếu + bố cục 2 cột + logo.
- Logo: tách từ logo chi hội (bỏ chữ, chim bồ câu, nền xanh) → `web/public/logo-nha-tho.png` + `favicon-logo.png`, Daniel đồng ý đưa lên repo công khai (ngoại lệ ghi trong mandatory-rules).
- `cap-nhat.ps1` gọi `tao-bieu-tuong.ps1 -ChiThuMuc`: cập nhật không tạo biểu tượng trên Desktop.
- CLAUDE.md: bỏ phần lặp với mandatory-rules, lệnh chạy 1 test dạng PowerShell ổ D: viết hoa. Skill cá nhân `bao-bug-phat-hien-them` (hỏi trước khi fix bug phát hiện thêm).
- Build/test (342)/lint/tsc pass.

**Bước tiếp theo:** Daniel cập nhật laptop (main) → thử FreeShow Cửa sổ nhỏ (không còn toast), bấm "Thêm vào OBS", thử camera điện thoại, buổi thử trưa ở nhà thờ.

## 20/12/2026 (7:30): FreeShow vẫn không lên live trên laptop
- Đo từ máy dev: máy chính có slide đúng (overlay WS "slide full", ảnh 1920×1080), trang `/loi-bai-hat` mở bằng Edge vẽ đúng, nhưng khung live (HLS) không có slide. Daniel đưa mật khẩu OBS WebSocket (không lưu ở đâu) → OBS laptop **không có** nguồn "Lời bài hát (tự động)" ở cảnh nào; khung vàng "Thêm vào OBS" nằm cuối thẻ, khuất dưới màn hình. Đã thêm qua WebSocket y như nút → slide lên live.
- Đổi slide lên OBS chậm 3–5 giây, trùng nhịp chụp 10 giây: FreeShow 1.6.8 khi đổi slide chỉ gửi `SHOW_DATA` + `OUT_SLIDE_CACHE`, **không gửi `OUT`** (đo bằng chính `createFreeshowConnection` + bấm phím). Hỏi `OUT` thì trả số slide mới ngay. Sửa `freeshowConnection`: hỏi `OUT` khi có `OUT_SLIDE_CACHE` và mỗi giây (`OUT_POLL_MS`), chỉ chụp lại khi OUT khác lần trước. Lời tự động với FreeShow cũng hết đứng lời.
- FreeShow giới hạn `OUTPUT_FRAME` 0,7 giây **chung cho mọi máy** và trả ảnh cho mọi máy: nhận ảnh do máy khác xin thì `freeshowSnapshot` chờ 1 nhịp rồi mới xin (trước đó xin ngay → bị bỏ qua → chờ 8 giây).
- Đo lại trên FreeShow máy dev: ảnh có sau ~1,5 giây mỗi lần đổi slide. Test 344, tsc, lint, build pass.

- Laptop cập nhật 3228610: đổi slide lên OBS ~1,75 giây, nhưng tấm chụp 1 giây sau khi bấm còn slide cũ, slide mới chỉ lên ở lượt chụp 10 giây. Chụp 5 tấm liền: 0,3 giây slide cũ, 1,1 giây chữ cũ đang mờ, 1,9 giây slide mới. Cửa sổ "Output 1" của FreeShow máy dev đang ẩn (1 màn hình) nên vẽ chậm. Sửa `freeshowSnapshot`: sau khi đổi slide chụp tới khi 2 tấm liền nhau giống nhau (`SNAPSHOT_FOLLOW_MAX` = 2 tấm thêm), `freeshowImages` báo tấm mới có khác tấm trước. Đo lại: slide mới có sau ~2,5 giây (máy chiếu thật hiện cửa sổ Output nên nhanh hơn).
- Daniel chọn "Tự thêm + giữ trên cùng": `obsOverlay.refresh` tự thêm lớp vào cảnh thiếu + `keepOnTop` (GetSceneItemList/SetSceneItemIndex); `attach(client)` nghe `SceneItemCreated`/`SceneItemListReindexed`; lệnh chạy lần lượt. Khung vàng chỉ khi OBS từ chối, chuyển lên đầu thẻ. HUONG-DAN-CAI-DAT + PDF sửa bước 3.4.5.
- Test 347, tsc, lint, build pass.

- Daniel không ở gần laptop → thử trên máy dev (server 3c546c1 + OBS 33 + FreeShow tại chỗ, laptop bản cũ vẫn nối FreeShow):
  - Gỡ lớp khỏi mọi cảnh rồi bật server: "thêm vào 4 cảnh", lớp nằm trên cùng (đúng tình huống laptop sáng nay).
  - Cảnh mới trống → tự thêm sau 0,11 giây; thêm nguồn đè lên → lớp lên lại trên sau 0,11 giây; kéo lớp xuống dưới → lên lại ngay. Đã xoá cảnh/nguồn thử.
  - Toàn màn hình: slide mới lên OBS ~2,6 giây sau khi bấm (cửa sổ Output FreeShow ẩn); Lời tự động: chữ đổi ngay (< 0,1 giây).
  - `RemoveInput` của OBS 33 chỉ gỡ lớp khỏi 1 cảnh khi nguồn đang dùng ở nhiều cảnh: giả lập phải `RemoveSceneItem` từng cảnh.
  - OBS mở bằng `--minimize-to-tray` nằm ở khay: `CloseMainWindow` + `taskkill` (không /F) không đóng được trong 15 giây; gửi WM_CLOSE vào cửa sổ ẩn "OBS …" thì đóng đúng cách.

- Daniel chọn sửa luôn: `Stop-Obs` gửi WM_CLOSE vào cửa sổ ẩn của OBS ở khay (`LiveObsWindow`, Add-Type). Thử thật: OBS ở khay đóng trong 1,2 giây, tự lưu.

- Laptop cập nhật 473d1c0 (đang phát, cảnh "Scene", FreeShow nền video tuyết, Toàn màn hình): lớp trình chiếu trên cùng ở cả 2 cảnh; đổi slide lên lớp trình chiếu OBS sau 1,45 / 1,81 giây (1 lần bấm thử không lọt vào FreeShow); cảnh thử "Thu lop" (không lên sóng): tự thêm lớp, nguồn mới/kéo lớp xuống → lớp lên lại trên cùng (~0,01 giây), đã xoá cảnh thử; khung live HLS có slide đúng.

**Bước tiếp theo:** thử ở nhà thờ trưa 20/12 (FreeShow có máy chiếu thật).

## 20/12/2026: Ghi hình khi đang phát (T20)
- Daniel chốt qua hộp câu hỏi: nút cạnh DỪNG PHÁT; đóng trang lúc đang ghi → hộp "Rời trang web?" có sẵn, trang bật ghi đóng > 30 giây (không còn trang điều khiển nào mở) → dừng + XOÁ bản ghi; thêm: hỏi khi Dừng phát/Tắt hệ thống, nơi lưu + Mở thư mục, cảnh báo ổ đĩa, Cài đặt "Nơi lưu bản ghi" (trống → ghi tạm rồi hỏi).
- Server: `recordService` (+ `recordObs`, `lib/recordFiles`: chuyển file khác ổ, `statfs`, hộp chọn thư mục PowerShell `-STA`, Explorer), `hub.hasControl(token)` (theo WebSocket, không theo ping JS nên tab nền bị trình duyệt hãm giờ không làm xoá nhầm), route `/api/record/*`, Dừng phát (web hay OBS) và Tắt hệ thống dừng ghi trước.
- Gọi thử OBS 33 trên máy dev: `SetRecordDirectory`, `GetRecordStatus` (`outputBytes`, `outputDuration`), `StopRecord` → `outputPath` dạng `C:/…` (gạch xuôi, đã chuẩn hoá), sự kiện `RecordStateChanged` có `outputState` `…_STOPPED` + `outputPath`. OBS máy dev ghi `.mp4`.
- Web: `components/control/record/*`, `recordService` (mock/real), Cài đặt `RecordFolderField`, mock `?disk=low`. Chụp Playwright mock: máy tính + điện thoại + hộp lưu + Cài đặt, không lỗi console.
- Test 362, tsc, lint, build pass.

**Bước tiếp theo:** thử ghi 1 buổi trên máy nhà thờ; cân nhắc đổi định dạng ghi của OBS sang MKV/Hybrid MP4 (MP4 thường hỏng file nếu OBS tắt đột ngột).
