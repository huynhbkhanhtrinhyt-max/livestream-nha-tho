# Live Nhà Thờ: phát hình và tiếng tới TV các tầng

Phần mềm này đưa **hình từ camera và tiếng từ mixer** ở phòng nhóm chính tới **TV ở các tầng và khu ngoài trời** qua mạng wifi/dây mạng của nhà thờ. Hình trên TV chậm chưa tới 1 giây so với thực tế. Không cần internet để xem trong nhà thờ. Nếu có internet, phần mềm còn phát được lên **Facebook** và **YouTube**. Dùng được cho mọi chương trình của nhà thờ.

Tiến độ chi tiết: [docs/KE-HOACH-TRIEN-KHAI.md](docs/KE-HOACH-TRIEN-KHAI.md).

## Hệ thống gồm gì

| Máy | Vai trò | Cần cài gì |
|---|---|---|
| **Máy chính** (phòng nhóm chính) | Camera + soundcard cắm vào máy này. Chạy OBS và máy chủ live. Người vận hành điều khiển mọi thứ trên **1 cửa sổ "Live Nhà Thờ"** | Cài 1 lần (bên dưới) |
| **Máy xem** (TV, laptop, điện thoại) | Mở 1 link chung để xem | **Không cài gì**, chỉ cần trình duyệt |
| **Điện thoại người vận hành** (tuỳ chọn) | Điều khiển từ xa, hoặc đi các tầng kiểm tra hình và tiếng | Không cài gì |

**Cấu hình tối thiểu của máy chính:**
- Windows 10/11 64-bit.
- Intel Core i5 đời 8 hoặc Ryzen 5 trở lên.
- RAM 8 GB (nên 16 GB), ổ SSD.
- **Cắm dây mạng**.
- OBS Studio 30 trở lên.


## Hướng dẫn nhanh

Từng bước chi tiết (tên menu OBS/FreeShow, chỉnh trễ thấp): [docs/HUONG-DAN-CAI-DAT.md](docs/HUONG-DAN-CAI-DAT.md). **Bản PDF có ảnh để in:** [docs/pdf/Huong-dan-Cai-dat.pdf](docs/pdf/Huong-dan-Cai-dat.pdf).

### Cài máy chính (1 lần)
1. Mở `https://github.com/huynhbkhanhtrinhyt-max/livestream-nha-tho/blob/main/scripts/Cai-dat.cmd` → bấm **⤓ Download raw file**.
2. Tắt OBS (nếu đang mở) → bấm đúp `Cai-dat.cmd` → **More info → Run anyway** → **Yes**. Chờ dòng xanh **CÀI ĐẶT XONG** (10–20 phút).
   - Người kỹ thuật có Git: `git clone --branch main https://github.com/huynhbkhanhtrinhyt-max/livestream-nha-tho.git C:\LiveStream` rồi bấm đúp `C:\LiveStream\scripts\Cai-dat.cmd`.
3. Có biểu tượng **Live Nhà Thờ** (logo nhà thờ) trên Desktop và trong thư mục `C:\LiveStream` (dự phòng).
4. Chỉnh OBS 1 lần (OBS 30+, tải ở https://obsproject.com/download): Settings → Stream: **WHIP**, `http://127.0.0.1:8889/live/whip`; Output: CBR 3500 Kbps, keyframe 2 s, baseline, B-frames 0, tuning trễ thấp.
5. Laptop trình chiếu: FreeShow 1.6.4+ (https://freeshow.app), bật **Settings → Other → Disable hardware acceleration**, tab **Stage** có layout không mật khẩu + mục **Output window** (bấm nút tròn +). Hoặc PowerPoint + `Live-PowerPoint.cmd` (tải ở `http://<IP máy chính>/live-powerpoint.cmd`).
6. Tuỳ chọn: slide qua dây HDMI (bộ chia HDMI + card thu HDMI cắm USB, thêm vào OBS bằng **Video Capture Device**); chiếu video YouTube (cài **Google Chrome**, mở bằng nút **Mở Chrome cho live**). Chi tiết: mục 3.5–3.6 của hướng dẫn cài đặt.

### Mỗi lần live
1. Bấm đúp biểu tượng **Live Nhà Thờ** (logo nhà thờ) trên Desktop (máy tự đóng OBS và phần mềm cũ còn chạy, rồi mở lại cho sạch).
2. Cửa sổ **Live Nhà Thờ** mở ra → **BẮT ĐẦU PHÁT**.
3. TV/laptop/điện thoại (không cài gì): mở link xem live (vd `http://192.168.1.10`) → nhập tên → **XEM LIVE**.
4. Xong lễ: **DỪNG PHÁT** → menu ☰ → **Tắt hệ thống live**.

Chi tiết và bảng "Nếu… thì…": [docs/HUONG-DAN-SU-DUNG.md](docs/HUONG-DAN-SU-DUNG.md). **Bản PDF có ảnh:** [docs/pdf/Huong-dan-Su-dung.pdf](docs/pdf/Huong-dan-Su-dung.pdf).

### Cập nhật phần mềm
- Trên trang điều khiển (máy chính): menu ☰ → **Cài đặt** → **Cập nhật phần mềm** → **CẬP NHẬT HỆ THỐNG LIVE**. Hệ thống tự tắt, lấy bản mới, tự bật lại (2–5 phút).
- Trang điều khiển lỗi: bấm đúp `C:\LiveStream\scripts\Cap-nhat.cmd`.
- Không cập nhật được khi đang phát sóng. Phần mềm **không bao giờ tự cập nhật**: chỉ lấy bản trên nhánh `main` (`git pull --ff-only`).
- Máy cài trước 21/12/2026: cập nhật xong, biểu tượng **BẬT HỆ THỐNG LIVE** trên Desktop tự đổi thành **Live Nhà Thờ** (logo nhà thờ). Cập nhật không tạo thêm biểu tượng mới.

## Tài liệu

- [Hướng dẫn cài đặt](docs/HUONG-DAN-CAI-DAT.md): GitHub → bộ cài → OBS → FreeShow/PowerPoint → đo trễ, cập nhật.
- [Hướng dẫn sử dụng](docs/HUONG-DAN-SU-DUNG.md): các bước trong đêm lễ, dùng điện thoại, bảng "Nếu… thì…".
- Bản PDF có ảnh từng bước (in cho người vận hành): [Cài đặt](docs/pdf/Huong-dan-Cai-dat.pdf) · [Sử dụng](docs/pdf/Huong-dan-Su-dung.pdf). Dựng lại: `node docs/pdf/_nguon/build.mjs` (cần Playwright + Edge).
- [Kế hoạch triển khai](docs/KE-HOACH-TRIEN-KHAI.md): dành cho người phát triển.

## Dành cho người phát triển

- Đọc [CLAUDE.md](CLAUDE.md) trước. Làm trên nhánh `dev`; `main` là bản ổn định cho máy nhà thờ.
- `npm run dev:web`: giao diện chạy bằng **dữ liệu giả** tại `http://localhost:5173` (thử tình huống bằng `?obs=off|starting|error|nosignal`, `?mediamtx=down`, `?internet=down`; xem `.claude/rules/mock-strategy.md`).
- `npm run dev:server` · `npm test` · `npm run lint` · `npm run build`.
- Thử mạng khi chưa có OBS/camera: `scripts\start-all.ps1` rồi `scripts\test-stream.ps1` (sọc màu + tiếng bíp), xem ở `http://<IP máy chính>:8889/live`.
