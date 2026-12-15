# Live Nhà Thờ: phát hình và tiếng tới TV các tầng

Phần mềm này đưa **hình từ camera và tiếng từ mixer** ở phòng nhóm chính tới **TV ở các tầng và khu ngoài trời** qua mạng wifi/dây mạng của nhà thờ. Hình trên TV chậm chưa tới 1 giây so với thực tế. Không cần internet để xem trong nhà thờ. Nếu có internet, phần mềm còn phát được lên **Facebook** và **YouTube**. Dùng được cho mọi chương trình của nhà thờ.

> **Tình trạng (16/12/2026):** đang hoàn thiện cho đêm **24/12/2026**.
> - **Đã chạy thật:** máy chủ hình MediaMTX + máy chủ web. TV xem được qua **link dự phòng** `http://<IP máy chính>:8889/live`.
> - **Còn chạy bằng dữ liệu giả:** giao diện xem live và trang điều khiển. Sẽ nối thật ở các bước T4–T8.
> - **Bộ cài 1 chạm** (Cách 1 bên dưới) sẽ có trước 19/12.
>
> Tiến độ chi tiết: [docs/KE-HOACH-TRIEN-KHAI.md](docs/KE-HOACH-TRIEN-KHAI.md).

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

Bảng đầy đủ (gồm điện thoại, TV và mẹo chạy mượt) ở mục **"Cấu hình tối thiểu để chạy mượt"** trong [docs/HUONG-DAN-SU-DUNG.md](docs/HUONG-DAN-SU-DUNG.md).

## Cài đặt máy chính (chỉ làm 1 lần)

### Cách 1: bộ cài 1 chạm (khuyên dùng; có trước 19/12)
1. Mở trang GitHub này → thư mục `scripts` → file **`Cai-dat.cmd`** → bấm nút tải về (**Download raw file**).
2. Bấm đúp file vừa tải. Windows hỏi quyền thì bấm **Yes**.
3. Làm theo chữ trên màn hình. Bộ cài sẽ hỏi:
   - Giờ bắt đầu chương trình (hiện trên màn chờ).
   - Stream key Facebook/YouTube. Chưa có thì bấm Enter để bỏ qua.
4. Xong sẽ có 2 biểu tượng ngoài Desktop: **BẬT HỆ THỐNG LIVE** và **CẬP NHẬT PHẦN MỀM**.
5. Dựng cảnh OBS 1 lần theo [docs/OBS-HUONG-DAN.md](docs/OBS-HUONG-DAN.md).

### Cách 2: cài tay (dùng được ngay bây giờ, dành cho người kỹ thuật)
Mở **PowerShell** (bấm Start, gõ `PowerShell`, Enter), chạy lần lượt:

1. **Cài phần mềm cần có:** Git, Node.js, FFmpeg, OBS.
   ```powershell
   winget install -e --id Git.Git
   winget install -e --id OpenJS.NodeJS.LTS
   winget install -e --id Gyan.FFmpeg
   winget install -e --id OBSProject.OBSStudio
   ```
   Cài xong thì **đóng PowerShell và mở lại** để máy nhận các lệnh mới.
2. **Tải code** (bản ổn định, nhánh `main`) về `C:\LiveStream` và dựng trang web:
   ```powershell
   git clone https://github.com/huynhbkhanhtrinhyt-max/livestream-giang-sinh.git C:\LiveStream
   cd C:\LiveStream
   npm ci
   npm run build
   ```
3. **Tải MediaMTX** (máy chủ hình, bản v1.22.1):
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\tai-mediamtx.ps1
   ```
4. **Tạo file cấu hình** `.env`: chạy `copy .env.example .env`, rồi mở `.env` bằng Notepad và điền:
   - `OBS_WS_PASSWORD=`: một mật khẩu tự đặt (dùng lại ở bước 6).
   - `STANDBY_TEXT=`: câu hiện trên màn chờ, ví dụ "Chương trình sẽ bắt đầu lúc 19:00".
   - `FB_RTMP_URL=`, `YT_RTMP_URL=`: chỉ điền khi phát Facebook/YouTube. **Không** gửi file `.env` cho ai, không đưa lên GitHub.
   - `CONTROL_PIN=`: để trống để dùng mã PIN mặc định (hỏi anh Daniel).
5. **Mở tường lửa** cho TV vào xem: bấm chuột phải vào PowerShell → **Run as administrator**, rồi chạy:
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File C:\LiveStream\scripts\open-firewall.ps1
   ```
6. **Cài OBS** (làm 1 lần, chi tiết ở [docs/OBS-HUONG-DAN.md](docs/OBS-HUONG-DAN.md)):
   - **Tools → WebSocket Server Settings:** bật, cổng **4455**, mật khẩu = `OBS_WS_PASSWORD` ở bước 4.
   - **Settings → Stream:** Service **WHIP**, Server `http://127.0.0.1:8889/live/whip`.
   - **Settings → Output:** CBR **3500 kbps**, keyframe **2 s**, profile **baseline**, **B-frames 0**.
7. **Bật hệ thống:**
   ```powershell
   cd C:\LiveStream
   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start-all.ps1
   ```
   Màn hình in ra **link xem live** (ví dụ `http://192.168.1.10`). Trang điều khiển trên máy chính: `http://localhost/dieu-khien`.
8. **Thử khi chưa có camera:**
   - Chạy `scripts\test-stream.ps1`: phát hình mẫu và tiếng "bíp".
   - Trên một laptop khác cùng mạng, mở `http://<IP máy chính>:8889/live`: phải thấy hình và nghe tiếng, chậm dưới 1 giây.
   - Bấm `Ctrl+C` để dừng phát thử.
9. **Tắt hệ thống:** `scripts\stop-all.ps1`.

Cách 2 chỉ cần làm 1 lần. Các lần sau chỉ chạy bước 7 và bước 9. Từ khi có Cách 1, các bước này gói vào biểu tượng Desktop.

## Cách sử dụng

### Mỗi lần live (người vận hành, trên máy chính)
1. Bật máy chính, cắm dây mạng, cắm camera và soundcard.
2. Bấm đúp **BẬT HỆ THỐNG LIVE** trên Desktop.
   - Cửa sổ **Live Nhà Thờ** tự mở ra. **Không phải vào web hay gõ địa chỉ.**
   - OBS cũng tự mở. Chờ khoảng 10 giây tới khi thấy **"Chưa phát sóng · OBS đã sẵn sàng"**.
3. Bấm **BẮT ĐẦU PHÁT** → thấy **ĐANG PHÁT SÓNG** kèm đồng hồ.
4. Đổi camera: bấm **Màn chờ / Camera 1 / Camera 2** ngay dưới khung hình.
5. Chữ chạy trên TV: gõ hoặc chọn câu có sẵn → **HIỆN CHỮ**.
6. Facebook/YouTube: bấm **Phát lên Facebook** / **Phát lên YouTube**.
7. Xong lễ: **DỪNG PHÁT** → menu ☰ → **Tắt hệ thống live**.

(Trong lúc chưa có bộ cài 1 chạm: bước 2 là chạy `scripts\start-all.ps1` rồi mở `http://localhost/dieu-khien`.)

### Máy xem: TV, laptop, điện thoại (không cài gì)
1. Bật **sau khi** máy chính đã bấm PHÁT SÓNG.
2. Mở trình duyệt, vào **link xem live**. Link lấy bằng nút **Sao chép** trên trang điều khiển, gửi qua Zalo hoặc gõ thẳng, ví dụ `http://192.168.1.10`.
3. Nhập **tên thiết bị** (ví dụ "TV Tầng 2") → bấm **XEM LIVE**. Máy nhớ tên, lần sau chỉ cần bấm **XEM LIVE** (trên TV: nút **OK** của remote).
4. Smart TV: lưu **dấu trang** để lần sau mở nhanh. Laptop cắm TV bằng dây HDMI: tắt chế độ ngủ.

### Dùng điện thoại
- **Điều khiển:**
  - Mở `http://<IP máy chính>/dieu-khien` → nhập **mã PIN** (hỏi anh Daniel). Mỗi lúc chỉ 1 máy được điều khiển.
  - Có 4 tab ở dưới cùng: **Phát sóng · Chữ chạy · FB/YT · Thiết bị**.
- **Đi các tầng kiểm tra:**
  - Mở link xem live → **XEM LIVE**. Điện thoại mặc định tắt tiếng.
  - Mục **Kiểm tra nhanh** cho biết hình tốt hay giật, có tiếng hay không (vạch tiếng nhảy), mạng mạnh hay yếu.
- Điện thoại phải bắt **wifi chính** của nhà thờ, không dùng 4G hay wifi khách.

### Khi có sự cố
- Xem bảng **"Nếu… thì…"** trong [docs/HUONG-DAN-SU-DUNG.md](docs/HUONG-DAN-SU-DUNG.md).
- Dự phòng cuối cùng: mở link `http://<IP máy chính>:8889/live`, hoặc dùng laptop cắm TV bằng dây HDMI.

## Cập nhật phần mềm

Khi được báo có bản mới: bấm đúp **CẬP NHẬT PHẦN MỀM** trên máy chính.
- Không cập nhật được khi đang phát sóng.
- Phần mềm **không bao giờ tự cập nhật**.
- Lúc chưa có biểu tượng: `stop-all.ps1` → `git pull --ff-only origin main` → `npm ci` → `npm run build`.

## Tài liệu

- [Hướng dẫn sử dụng](docs/HUONG-DAN-SU-DUNG.md): cấu hình tối thiểu, các bước trong đêm lễ, dùng điện thoại, cách xử lý khi có sự cố.
- [Hướng dẫn cài đặt](docs/HUONG-DAN-CAI-DAT.md): máy chính, máy xem live, chuẩn bị mạng, thử hạ tầng.
- [Hướng dẫn OBS](docs/OBS-HUONG-DAN.md): cho người kỹ thuật dựng cảnh, lời bài hát.
- [Kế hoạch triển khai](docs/KE-HOACH-TRIEN-KHAI.md): dành cho người phát triển.

## Dành cho người phát triển

- Đọc [CLAUDE.md](CLAUDE.md) trước. Làm trên nhánh `dev`; `main` là bản ổn định cho máy nhà thờ.
- `npm run dev:web`: giao diện chạy bằng **dữ liệu giả** tại `http://localhost:5173` (thử tình huống bằng `?obs=off|starting|error|nosignal`, `?mediamtx=down`, `?internet=down`; xem `.claude/rules/mock-strategy.md`).
- `npm run dev:server` · `npm test` · `npm run lint` · `npm run build`.
