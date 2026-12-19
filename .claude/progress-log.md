# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-19 (sáng) — Sửa trình chiếu PowerPoint/FreeShow, dải nền mờ cho lời, QR link xem live

**Đã hoàn thành:**
- Daniel chốt qua 2 lượt hộp câu hỏi (T16): bố cục đổi chỗ thẻ, cỡ lời 3cqw, QR nhỏ bên phải, dải nền mờ kiểu slide.
- Đo FreeShow thật (192.168.1.27, 1.6.x): `OUT` tới trước, ảnh `STREAM_FRAME` (nhị phân, 1280×675) tới ~0,2–1,1 giây sau theo hiệu ứng chuyển, rồi **ngừng** (chỉ gửi khi màn hình đổi). Server cũ bỏ ảnh < 0,8 giây + chặn 500 ms → nhiều slide không có ảnh, hết 1,5 giây thì ẩn = "chỉ slide đầu, bật tắt".
- `freeshowConnection`: giữ ảnh mới nhất, báo khi im 250 ms (tối đa 1 giây/lần với nền video); `freeshowJpeg.ts` tách ra. `projectorRegistry` nhận mọi ảnh của slide hiện tại; `IMAGE_GRACE_MS` 3 giây.
- `chromaKey.ts` tách nền kiểu "độ đục nhỏ nhất" theo màu nền tìm được → hộp đen mờ trên nền xanh giữ lại.

- (Trưa) Máy chiếu HDMI đen = do FreeShow (đọc mã nguồn: Stage có ô **Current output** → `createCaptureSurface` dựng cửa sổ ẩn chụp bằng GPU rồi cửa sổ HDMI lấy hình từ đó, hỏng trên máy này). Cách chữa: FreeShow 1.6.8 bật **Settings → Other → Disable hardware acceleration** + thêm lại ô Current output. Daniel làm xong: máy chiếu vẫn có hình, server nhận ảnh từng slide ~0,3–0,7 s sau khi bấm, hình live không tắt.
- Khi đó FreeShow gửi ảnh liên tục ~16 ảnh/giây: `freeshowConnection` bỏ ảnh y hệt ảnh vừa báo (slide mới thì luôn báo lại, vì điệp khúc lặp có ảnh giống hệt).

**Trạng thái hiện tại từng phần:**
- FreeShow Toàn màn hình/Cửa sổ nhỏ chạy được trên server thật (đo bằng WS overlay + `/api/slide-image.jpg`).
- Nút "BẬT HỆ THỐNG LIVE" khi server đang chạy chỉ bỏ qua, không nạp code mới (Daniel tưởng đã bật lại). Chưa sửa.

**Bước tiếp theo (session sau nên làm gì):**
- Daniel xem trên TV/OBS: slide FreeShow đổi theo, không bật tắt; máy chiếu HDMI vẫn ổn sau vài bài.
- Ghi vào `docs/OBS-HUONG-DAN.md`/hướng dẫn: máy FreeShow phải bật "Disable hardware acceleration" + ô Current output.

**Quyết định quan trọng & lý do:**
- Lấy ảnh "khi FreeShow ngừng gửi" thay vì "sau X giây": không phụ thuộc độ dài hiệu ứng chuyển slide của từng máy.

### 2026-12-18 (khuya) — Báo mất kết nối / kết nối kém, link camera 6 ký tự, điều tra FreeShow không lên hình

**Đã hoàn thành:**
- Daniel chốt qua 3 lượt hộp câu hỏi (T15 trong kế hoạch). Agent Sonnet làm UI, tôi làm server + đo chất lượng.
- FreeShow không lên hình: máy 192.168.1.27 để "Toàn màn hình"; FreeShow gửi chữ bình thường nhưng không gửi ảnh vì màn hình Stage chưa có mục **Current output** (đọc mã nguồn FreeShow: `stageHasOutput`; `STREAM_SUBSCRIBE/STREAM_FRAME` chỉ có từ 1.6.4, máy chính đang 1.6.8). Thêm cảnh báo + hướng dẫn, không đổi code kết nối.
- `server/src/services/publishQuality.ts`: chấm phiên publish (mất > 2% gói / đứng hình, hết sau 3 lần tốt) → `MediamtxState.weakPaths` → `stream.weak` + `CameraView.signal` (`liveCameras` nhớ máy đã từng gửi → `lost`).
- `presenceService`: `quality` + `lost()` (giữ 60 giây). Máy xem: `lib/player/viewerQuality.ts` → `viewer:status.quality`. `studioService` bỏ mức tiếng cũ quá 2 giây.
- Mã link camera 6 ký tự (`TOKEN_ALPHABET`), mã cũ tự đổi lúc bật server, `failureLimiter` 10 lần sai/phút/IP → 429. `shared/viewer.ts` tách từ `protocol.ts` (giữ ≤ 200 dòng).
- UI (Sonnet): `ConnectionNote`, `StreamConnectionNote`, `ProjectorConnectionNote`, `streamNote`/`restreamNote` (+ test), hộp camera hết tràn. Mock mới: `?camera=lost|weak`, `?stream=weak`, `?lyrics=offline|noimage`, `?audio=lost`, `?restream=retrying`, `?viewer=weak|lost`.
- Build + 268 test + lint pass.

**Trạng thái hiện tại từng phần:**
- Server cổng 80 anh đang chạy vẫn là bản cũ (không tự tắt khi đang dùng). Bật lại hệ thống thì link camera đổi sang mã 6 ký tự → điện thoại quét lại QR.
- Ngưỡng "Mạng yếu" (2% gói) chưa thử với điện thoại thật trên wifi nhà thờ.

**Bước tiếp theo (session sau nên làm gì):**
- Daniel thêm Current output trong FreeShow, thử Cửa sổ nhỏ / Toàn màn hình; thử điện thoại camera tắt wifi giữa chừng; rút soundcard xem bàn âm thanh báo.
- Merge `dev` → `main` khi Daniel duyệt.

**Quyết định quan trọng & lý do:**
- Mã 6 ký tự thay vì 2 số (Daniel chọn): 2 số người trong wifi đoán ra ngay và đưa được hình lên live; 6 ký tự + chặn đoán vẫn đủ ngắn để gõ tay.
- "Kết nối kém" đo ở máy chủ (gói mất của phiên gửi hình) cho camera/OBS, ở chính máy xem cho TV: không cần cài gì thêm.

### 2026-12-18 (tối) — Thiết bị trình chiếu + FreeShow, Phòng phát, điện thoại làm camera, trang vào xem gọn, số trễ ms

**Đã hoàn thành:**
- Daniel chốt qua 4 lượt hộp câu hỏi (chi tiết ở `docs/KE-HOACH-TRIEN-KHAI.md` T12–T14). Làm liên tục, xong phần nào commit + báo phần đó.
- Agent Sonnet: trang vào xem gọn ~50% (TV giữ to), tự điền tên máy theo User-Agent, "Kiểm tra nhanh" hiện "trễ N ms" (`lib/player/latency.ts`). Commit `867ef49`.
- Agent Sonnet: kết nối FreeShow `server/src/services/freeshow/` (socket.io cổng Stage 5511, quét LAN /24, đọc slide theo layout refs, ảnh khung hình `STREAM_FRAME`). Thêm `socket.io-client`.
- Thiết bị trình chiếu: `lyricsService` + `projectors/{projectorRegistry,projectorStore,projectorDisplay}`; `shared/slideKind.ts` (luật tựa đề/lời/home/khác, thử trên show FreeShow + PowerPoint mẫu ở `Business/`); REST mới `PUT /api/lyrics/active`, `PUT|DELETE /api/lyrics/projectors/:id`, `PUT /api/lyrics/hidden`, `POST /api/lyrics/scan`; web `components/control/projector/*`, `components/overlay/*` (đơn vị cqw, dùng chung cho OBS và khung xem trước), `lib/chromaKey.ts`. Font tựa đề `@fontsource/playfair-display`.
- Thử thật với server tạm cổng 3001 (OBS trỏ cổng trống để không đụng OBS của anh): tự thấy FreeShow "Máy chính", laptop PowerPoint giả gửi slide nền xanh → tựa đề, lời 2 dòng, ẩn/hiện, cửa sổ nhỏ xoá nền xanh đều đúng (ảnh trong scratchpad). Review bằng agent code-reviewer, sửa 8 điểm.
- `npm test` 207 test, lint, build pass. Hướng dẫn chỉnh OBS trễ thấp: `docs/OBS-HUONG-DAN.md` mục 6. Commit `5712714`.
- Phòng phát (T13, commit `7348c48`): tab thứ 2 của `/dieu-khien` (máy tính: `ViewTabs`; điện thoại: tab thứ 5). Lưới cảnh có ảnh nhỏ (`GetSourceScreenshot` 1 hình/giây), bấm là lên sóng, chuyển cảnh Mờ dần/Cắt; bàn âm thanh (`InputVolumeMeters`, kéo -60..+6 dB, tắt tiếng, cảnh báo sắp rè/chưa nghe tiếng). `studioService` gắn sự kiện vào client OBS lúc tạo, WebSocket `role=studio`.
- Điện thoại làm camera (T14): agent Sonnet làm `cameraService`, `https/{tlsCert,cameraRoutes,httpsServer}`, `CameraPage`/`CameraViewPage`, `whipPublisher`, path MediaMTX `~^cam[1-8]$` (thử thật với MediaMTX tạm + Chromium camera giả: WHIP 201, xem lại được). Tôi nối: `liveCameras.ts` (cổng https 8443, `publishing` theo `mediamtxService.onlinePaths`), `cameraObs` (tự tạo cảnh "Điện thoại N" trong OBS), `CameraDialog` (mã QR `qrcode`), REST `POST/DELETE /api/cameras`, firewall `LiveStream-Camera`. Thử server tạm: thêm/xoá, trang https, mã sai → 404.

**Trạng thái hiện tại từng phần:**
- Server cổng 80 anh đang chạy vẫn là bản cũ; `web/dist` đã build bản mới → tắt/bật lại hệ thống để dùng.
- FreeShow: chưa thử lúc đang chiếu bài (cần người bấm chiếu; Claude không được dùng cổng Remote 5510). Ảnh khung hình FreeShow (Cửa sổ nhỏ / Toàn màn hình) chưa xác minh được.
- `data/projectors.json` trên máy dev để trống (đã xoá dấu vết máy thử).

**Bước tiếp theo (session sau nên làm gì):**
- Daniel thử thật: FreeShow chiếu 1 bài (lời tự động + ảnh khung hình), Phòng phát với OBS thật (tên chuyển cảnh, nguồn tiếng, ảnh nhỏ), điện thoại thật làm camera (Android + iPhone, cảnh trong OBS có hình + tiếng). OBS CEF không giải mã H264 thì bỏ `preferH264` (dùng VP8).
- Máy nhà thờ sau khi cập nhật phải chạy lại `open-firewall` (cổng 8443) và BẬT lại hệ thống (MediaMTX nạp path cam).
- Merge `dev` → `main` khi Daniel duyệt.

**Quyết định quan trọng & lý do:**
- FreeShow đọc qua cổng Stage (không cần cài gì trên laptop, không cần mật khẩu Remote). Phân loại slide bằng luật vì chạy offline, tức thì, đủ đúng với slide của hội thánh; sai thì "Ẩn slide này".
- Lớp lời trong OBS không làm nhoè được camera → dải tối ~65% mép trên mờ dần.
