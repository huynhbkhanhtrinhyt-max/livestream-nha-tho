# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-22 (chiều) — T23: bỏ tab Phòng phát, sửa lỗi OBS không nhận hình điện thoại, tắt hệ thống xoá hẳn điện thoại

**Đã hoàn thành:**
- `/init`: CLAUDE.md sửa 7 chỗ lệch code (đã thử: đọc `services/obsPreview.ts` thì `streaming-pipeline.md` tự nạp; `scripts/lib/common.ps1`; ping ngắt sau 2 lần; validate + mã `ServiceError`; bộ cài; MediaMTX v1.22.1), commit riêng 38f76fb.
- Lỗi OBS không nhận hình điện thoại (đọc log MediaMTX + hỏi OBS đang chạy, chỉ đọc): "Điện thoại 1" thêm bằng bản 21/12 nên nguồn nằm trong cảnh riêng kiểu cũ; cảnh đó bị xoá trong OBS ~12:30 → mất nguồn; 12:34 điện thoại gửi hình nhưng OBS không còn nguồn nào đọc `cam1`, server chỉ thêm lại khi OBS nối lại. Sửa: `liveCameras.syncObs` (gọi từ `mediamtx.onChange`) thêm nguồn (ẩn) vào cảnh đang phát khi điện thoại vừa bắt đầu gửi hình (`cameraObs.ensure(…, toScene)`).
- Bỏ tab Phòng phát (Daniel chốt qua hộp câu hỏi, giữ Chuyển cảnh): `SoundButton` (Popover shadcn) = nghe trên máy này + `AudioMixer`; `TransitionButtons` dưới nút cảnh; `sources/AddSourceButtons` ([Mở Chrome cho live] cạnh [Điện thoại làm camera]); điện thoại còn 4 tab. Xoá `StudioView`, `MobileStudioTab`, `SceneGrid` và `studio:thumbs` (OBS khỏi chụp ảnh mọi cảnh mỗi giây).
- Mỗi buổi live bắt đầu sạch (Daniel chọn "xoá hẳn điện thoại"): `services/sessionCleanup.ts` gỡ nguồn `Điện thoại N (camera)`, cảnh kiểu cũ chỉ còn lớp tự động, `Chrome cho live`; Tắt hệ thống gọi `endSession` trước khi tắt MediaMTX; bật lại thì `createLiveCameras` xoá điện thoại sót, lần nối OBS đầu chạy `cleanObs`.
- Bug phát hiện thêm (Daniel chọn Fix luôn): lớp Lời bài hát bị xoá trong OBS giữa buổi thì `obsOverlay` tự thêm lại (`SceneItemRemoved`/`InputRemoved`, gom loạt sự kiện 300 ms).
- Câu hướng dẫn HDMI rõ hơn: card thu thêm bằng Video Capture Device (ô Device chọn card thu); Image Slide Show chỉ chiếu ảnh có sẵn, không nhận HDMI (Daniel hỏi, điều Daniel nói chưa đúng).
- QA (agent qa-tester, Playwright, dữ liệu giả, 1366/1440/390): đạt 5/6, không lỗi console. Lỗi do lần sửa này: bảng âm thanh tràn đáy màn hình điện thoại (390×844; 360×640 lật lên mất tiêu đề) → sửa: cao tối đa = chỗ trống Radix tính (`--radix-popover-content-available-height`, chừa 8px), cuộn trong bảng; kiểm lại 4 cỡ đều nằm trọn.
- Hướng dẫn sử dụng .md + HTML, chụp lại 6 ảnh (dữ liệu giả; `am-thanh.png` thay `phong-phat.png`), sửa vị trí số tròn (cả hướng dẫn cài đặt), dựng lại 2 PDF; rules (design-system, ws-protocol, mock-strategy, streaming-pipeline), CLAUDE.md. Đã push `dev` + `main` (15d3ace).
- Sau đó, 2 bug phát hiện thêm (Daniel chọn fix cả 2): lớp / cảnh phụ `_HDMI …` bị xoá trong OBS thì tự dựng lại (`services/obsHdmiWatch.ts` → `hdmiService.refreshObs`); thẻ Thiết bị xem live đưa lên dưới Link (b201569) rồi Daniel đổi lại thứ tự cũ (Thiết bị trình chiếu ở trên): lấy lại `ControlDashboard.tsx` + 3 ảnh + 2 PDF từ 15d3ace. 487 test, tsc, lint, build pass; bản dựng không có cú pháp mới hơn Chrome 79.

**Trạng thái hiện tại từng phần:**
- Chưa thử bản mới với OBS thật: hệ thống live trên máy dev đang chạy bản cũ từ 12:29, không tự tắt/bật lại.
- Máy dev: cảnh "Scene" đang thiếu lớp Lời bài hát (bị xoá trong OBS); bản mới bật lên tự thêm lại.

**Bước tiếp theo (session sau nên làm gì):**
- Bật lại hệ thống live (máy dev rồi máy nhà thờ: Cài đặt → Cập nhật), thử theo mục T23 trong kế hoạch.

**Quyết định quan trọng & lý do:**
- Tắt hệ thống = xoá hẳn điện thoại, link cũ hết dùng (Daniel chọn, thay vì giữ link và chỉ gỡ nguồn).
- Giữ Chuyển cảnh dù bỏ tab Phòng phát (Daniel chọn).
- Lớp tự động (Lời bài hát, `_HDMI …`) bị xoá thì tự thêm lại: muốn ẩn lời thì bấm Tắt ở thẻ Thiết bị trình chiếu, không xoá trong OBS.
- Cột phải giữ Link → Thiết bị trình chiếu → Thiết bị xem live → FB/YT (Daniel đổi lại sau khi thử): laptop 1366×768 phải cuộn mới thấy Thiết bị xem live, có chủ đích (ghi trong design-system để QA khỏi báo lại).

### 2026-12-22 (rạng sáng) — T22: Chrome tự thêm nguồn, điện thoại thành nguồn trong cảnh, xem trước OBS, màn chờ có ảnh nền, bản nhẹ 480p, test lời tự động HDMI

**Đã hoàn thành:**
- `/init`: CLAUDE.md sửa chỗ sai (Wake Lock có dùng ở trang điện thoại làm camera), thêm: chuỗi gọi lại khi OBS vừa nối, quy ước tên `_` trong OBS, luồng điện thoại làm camera, phạm vi nạp của rules.
- Daniel chốt qua hộp câu hỏi (nguồn mới thêm ở dạng **ẩn**; test HDMI dùng lời hết bản quyền + ảnh tự dựng, lỗi thì sửa luôn; làm ngay bản nhẹ 480p; làm "Xem trước OBS" + màn chờ có xem thử và ảnh nền; xong push `dev` + `main` rồi tắt máy).
- Chrome cho live: `services/liveChrome.ts` tự thêm Window Capture `Chrome cho live` (WGC, co vừa khung, ẩn) vào cảnh đang phát, chờ cửa sổ YouTube mới rồi trỏ nguồn vào (đếm theo số cửa sổ cùng tiêu đề), Desktop Audio đang thu thì không bật `capture_audio`. API trả `{source, scene}`.
- Điện thoại làm camera: `cameraObs` thêm nguồn `Điện thoại N (camera)` (ẩn) vào cảnh đang phát, không tạo cảnh riêng; `onAir` = nguồn đang hiện; `SourceButtons` hiện tình trạng điện thoại; thêm "Nguồn trong cảnh" vào tab Phòng phát.
- Xem trước OBS khi chưa phát (`services/obsPreview.ts`, `hooks/useObsPreview.ts`, `PreviewVideo` có `obsReady`).
- Màn chờ: `standby/StandbyPreview` (đúng `StandbyScreen` thu nhỏ) + `standby/StandbyImagePicker`; server `standbyImageService` (`data/standby/`, kiểm đầu file, ≤ 5 MB), `GET /api/standby-image` công khai (mandatory-rules mục 3 đã ghi).
- Bản nhẹ 480p (trợ lý làm): path `live-low` runOnDemand + `lib/player/qualityPolicy.ts`; thử MediaMTX thật: 854×480 ~30 hình/giây có tiếng, ~36% 1 nhân, ~15 s không ai xem thì tắt; chưa phát mà xin `live-low` thì MediaMTX trả 400 sau 10 s nên web chỉ xin khi đã có hình.
- Test HDMI (trợ lý làm): 17 ảnh slide mẫu + 20 BMP nhỏ (`server/src/lib/__fixtures__/hdmi-slides/`, 1,4 MB, dựng lại bằng `npx tsx server/src/lib/__fixtures__/hdmi-slides/buildSlides.ts`). Sửa 4 lỗi: nhận đổi slide theo nét chữ (`detailChange`, trước đó slide lời kế tiếp cùng kiểu hoặc nền video có thể đứng ở lời cũ); đọc 2 lượt khi độ tin cậy < 90 (chữ trắng trên nền ảnh 40% → 100%); ảnh lớn xin BMP rồi đưa tesseract PGM (nhanh hơn PNG/BMP); `cleanOcrText` bỏ ký tự lẻ, dòng ©/CCLI; `slideKind` nhận chữ mất dấu.
- Thử với OBS 33.0.3 thật trên máy dev (hệ thống live bản cũ đang chạy từ 1:52): Chrome thêm nguồn ẩn + trỏ đúng cửa sổ ~1 s, bấm lần 2 nhận cửa sổ mới; điện thoại thêm nguồn ẩn, xoá thì mất; ảnh xem trước 11 KB; BMP lớn 1600×900 OBS trả được, đọc chữ 0,7 s. Đã gỡ hết nguồn/cảnh thử.
- Hướng dẫn `.md` + HTML nguồn + dựng lại 2 PDF (bản 22/12); rules (ws-protocol, design-system, mock-strategy, mandatory-rules, streaming-pipeline) cập nhật. 470 test, tsc, lint pass; bản dựng thử: không còn cú pháp mới hơn Chrome 79.

**Trạng thái hiện tại từng phần:**
- Chưa thử ở nhà thờ: điện thoại thật làm camera, YouTube thật (tiếng), TV với ảnh nền, điện thoại xem bản nhẹ, CPU máy chính khi bản nhẹ + OBS cùng chạy.
- Cảnh "Điện thoại N" do bản cũ tạo vẫn còn trong OBS (máy dev có "Điện thoại 1"): giữ tới khi xoá điện thoại đó.
- Lọc dòng bản quyền mới áp dụng cho chữ đọc từ hình HDMI, chưa cho chữ FreeShow/PowerPoint gửi qua mạng.

**Bước tiếp theo (session sau nên làm gì):**
- Máy nhà thờ: menu ☰ → Cài đặt → cập nhật (cần internet: `npm ci` tải thêm tesseract.js, plugin-legacy…), rồi thử theo checklist T22 + T21.
- Máy nhà thờ yếu mà OBS giật khi có điện thoại xem bản nhẹ: đổi `-preset veryfast` → `superfast` trong `mediamtx/mediamtx.yml` (path `live-low`).

**Quyết định quan trọng & lý do:**
- Nguồn tự thêm luôn **ẩn**: tránh lỡ đưa trang chủ YouTube / điện thoại chưa gửi hình lên sóng.
- Bản nhẹ dùng `runOnDemand`: không ai xem bản nhẹ thì máy chính không mã hoá thêm.
- 1 commit gộp T21 + T22 (nhiều file chung, tách ra sẽ có commit không dựng được).

### 2026-12-21 (tối) — Bỏ Ghi hình, TV cũ trắng màn hình, nguồn trong cảnh, Chrome cho YouTube, slide qua HDMI + 3 cách Lời tự động, biểu tượng Live Nhà Thờ

**Đã hoàn thành:**
- `/init`: CLAUDE.md sửa chỗ lệch code (ảnh FreeShow chụp từng tấm, record.ts…); nhật ký sắp lại; checklist thêm T12–T21; mandatory-rules mục 12 bỏ "mã QR" (đã làm 19/12).
- Bỏ Ghi hình (T20): gỡ 17 file + mọi chỗ nối. `data/settings.json` cũ có `recordFolder` vẫn đọc được.
- TV LG 65UP7550PTC (webOS 6 ≈ Chrome 79) mở link chỉ trắng: bản dựng có `?.` `??` `||=` `static {}`. `web/vite.config.ts` dựng cho Chrome 64+ (plugin-legacy + polyfill, gỡ `@layer` bằng csstools). Kiểm cây cú pháp (acorn): không còn cú pháp mới hơn Chrome 79; Edge mới chạy đúng 3 trang.
- Nguồn trong cảnh (`obsSources` + `SourceButtons`), Chrome cho live (`lib/chrome.ts` + `LiveChromeButton`), slide qua HDMI (`hdmiService`, `obsHdmi`, `hdmiLayout`, `hdmiOcr`, `lib/ocrEngine.ts`, `routedDisplay`; web `SlideSourceSwitch`, `HdmiPanel`, `HdmiLyricsMethod`).
- Biểu tượng "Live Nhà Thờ" + logo (`scripts/live-nha-tho.ico`; `tao-bieu-tuong.ps1 -ChiThuMuc` đổi tên biểu tượng cũ, không tạo thêm); hướng dẫn + 2 PDF.
- Test 370, tsc, lint pass. OBS 33 (đọc thử): có `chroma_key_filter_v2`, `luma_key_filter_v2` (tên thông số khớp code), `color_source_v3`, ảnh BMP 24 bit.

**Trạng thái hiện tại từng phần:**
- `web/dist` chưa dựng lại (máy chặn ghi đè bản đang chạy khi Daniel chưa đồng ý); hệ thống live trên máy dev vẫn chạy bản bc48cd5 (server cũ).
- Chưa thử với OBS thật: lớp HDMI, 3 cách Lời tự động, chọn nguồn, nút Chrome. Chưa thử TV LG thật với bản mới. Chưa commit/push.

**Bước tiếp theo (session sau nên làm gì):**
- Dựng `web/dist` → Tắt hệ thống live → bấm đúp biểu tượng → thử TV LG + tính năng mới → commit + push dev → Daniel duyệt merge main → máy nhà thờ cập nhật trước tổng duyệt 22/12.

**Quyết định quan trọng & lý do:**
- Daniel chọn: bấm 1 nguồn = chỉ chiếu nguồn đó; nút chuyển HDMI/Mạng ở đầu thẻ; làm cả 3 cách lấy chữ để người vận hành thử; nút Chrome trong thẻ Xem live; tên biểu tượng "Live Nhà Thờ".
- Đọc chữ dùng tesseract.js (Windows OCR không có tiếng Việt), dữ liệu tiếng Việt trong node_modules nên chạy không cần internet; đo trên máy dev ~0,6 giây/slide.
- Cảnh phụ OBS tên bắt đầu "_" (không hiện trên nút cảnh / danh sách nguồn); chưa dùng HDMI thì không đụng cảnh OBS.
- App cài bằng USB cho TV LG không làm được (webOS chỉ cài từ kho LG); đề xuất đầu Android TV sau Giáng sinh.
