# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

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

### 2026-12-20 — Sửa lỗi buổi thử sáng 20/12 (FreeShow, lớp trình chiếu OBS) + Ghi hình khi đang phát (T19, T20)

**Đã hoàn thành:**
- FreeShow chụp từng tấm bằng `OUTPUT_FRAME` (`freeshowSnapshot.ts` + `freeshowImages.ts`): hết thông báo "Output screen capture" trên FreeShow; `freeshowBurst` chỉ còn dự phòng khi 2 lần không trả lời. Đổi slide thì chụp tới khi 2 tấm liền nhau giống nhau (`SNAPSHOT_FOLLOW_MAX`).
- FreeShow 1.6.8 không gửi `OUT` khi đổi slide (chỉ `SHOW_DATA` + `OUT_SLIDE_CACHE`): `freeshowConnection` hỏi `OUT` khi có `OUT_SLIDE_CACHE` và mỗi giây (`OUT_POLL_MS`). `OUTPUT_FRAME` giới hạn 0,7 giây chung cho mọi máy: nhận ảnh do máy khác xin thì chờ 1 nhịp rồi mới xin.
- Lớp trình chiếu OBS: `obsOverlay.refresh` tự thêm "Lời bài hát (tự động)" vào cảnh thiếu + giữ trên cùng (`attach(client)` nghe `SceneItemCreated`/`SceneItemListReindexed`, lệnh chạy lần lượt); khung vàng "Thêm vào OBS" chỉ khi OBS từ chối, ở đầu thẻ. HUONG-DAN-CAI-DAT + PDF sửa bước 3.4.5.
- `lyricsService`: máy lên hình chưa chọn hoặc đã mất nối mà máy vừa nối là máy duy nhất đang nối thì tự lên hình (trước đó FreeShow máy chính không lên live); 2 máy cùng nối vẫn để người điều khiển chọn.
- 3 agent rà code âm thanh/trình chiếu/camera → Daniel chọn sửa 12 bug (danh sách ở T19 trong kế hoạch). Trang điều khiển 2 cột; logo nhà thờ `web/public/logo-nha-tho.png` + `favicon-logo.png`; `web/index.html` tắt hộp "Translate page".
- Script: `Stop-Obs` gửi WM_CLOSE vào cửa sổ ẩn của OBS ở khay (đóng ~1,2 giây, OBS tự lưu); `cap-nhat.ps1` gọi `tao-bieu-tuong.ps1 -ChiThuMuc` (cập nhật không tạo biểu tượng Desktop).
- T20 Ghi hình: `recordService` (+ `recordObs`, `lib/recordFiles`: chuyển file khác ổ, `statfs`, hộp chọn thư mục PowerShell `-STA`), `hub.hasControl(token)`, route `/api/record/*`; Dừng phát (web hay OBS) và Tắt hệ thống dừng ghi trước. Web: `components/control/record/*`, Cài đặt `RecordFolderField`, mock `?disk=low`.
- Test 362, tsc, lint, build pass.

**Trạng thái hiện tại từng phần:**
- Laptop bản 473d1c0 (đang phát): đổi slide lên OBS 1,5–1,8 giây, lớp trình chiếu nằm trên cùng ở cả 2 cảnh, cảnh thử mới được tự thêm lớp, khung live có slide. Máy dev: Lời tự động < 0,1 giây, Toàn màn hình ~2,6 giây (cửa sổ Output của FreeShow ẩn nên vẽ chậm).
- Ghi hình mới gọi thử OBS 33 trên máy dev (`SetRecordDirectory`, `GetRecordStatus`, `StopRecord` → `outputPath`), OBS máy dev ghi `.mp4`; giao diện chụp Playwright với dữ liệu giả, không lỗi console. Chưa ghi buổi thật.
- Nhật ký chưa có kết quả buổi thử ở nhà thờ trưa 20/12.

**Bước tiếp theo (session sau nên làm gì):**
- Thử ở nhà thờ: FreeShow với máy chiếu thật; ghi 1 buổi thật, kiểm file mở được.
- Cân nhắc đổi định dạng ghi của OBS sang MKV/Hybrid MP4 (MP4 thường hỏng file nếu OBS tắt đột ngột).

**Quyết định quan trọng & lý do:**
- Lớp trình chiếu "Tự thêm + giữ trên cùng" (Daniel chọn): laptop sáng 20/12 không có lớp ở cảnh nào, khung vàng "Thêm vào OBS" nằm khuất cuối thẻ.
- Ghi hình: trang bật ghi đóng > 30 giây mà không còn trang điều khiển nào mở → dừng + XOÁ bản ghi (Daniel chọn). Đo theo WebSocket (`hub.hasControl`), không theo ping JS, vì tab nền bị trình duyệt hãm giờ sẽ làm xoá nhầm.
- OBS ở khay: Daniel chọn sửa luôn (trước đó chờ 15 giây rồi buộc tắt).
- Logo nhà thờ (chỉ hình toà nhà) lên repo công khai: Daniel đồng ý, ngoại lệ ghi trong mandatory-rules mục 4.
- CLAUDE.md bỏ phần lặp với mandatory-rules, thêm lệnh chạy 1 test bằng PowerShell ổ D: viết hoa; thêm skill cá nhân `bao-bug-phat-hien-them` (hỏi trước khi fix bug phát hiện thêm).
