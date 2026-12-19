# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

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
