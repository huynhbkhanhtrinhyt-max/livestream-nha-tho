# Hướng dẫn cài đặt Live Nhà Thờ

Làm 1 lần trên máy chính (phòng nhóm chính) và trên laptop trình chiếu. Mã PIN: hỏi anh Daniel.
Ký hiệu: **✓** = thấy vậy là đúng · **⚠** = không thấy thì làm gì. Bản PDF có ảnh từng bước: [pdf/Huong-dan-Cai-dat.pdf](pdf/Huong-dan-Cai-dat.pdf).

## Bước 0. Chuẩn bị
1. Máy chính: Windows 10/11 64-bit, Core i5 đời 8 / Ryzen 5 trở lên, RAM 8 GB (nên 16 GB), ổ SSD.
2. Máy chính **cắm dây mạng** vào router chính. Không có dây thì bắt **wifi chính** (5 GHz), không dùng wifi khách.
3. Đăng nhập Windows bằng **tài khoản có quyền quản trị (Admin)**. Dùng luôn tài khoản này để phát live.
4. Router: giữ chỗ IP cho máy chính (DHCP reservation), tắt **client isolation** trên wifi chính. Mọi tầng phải cùng dải IP với máy chính (router tầng khác dải thì chuyển sang **AP mode**).

## Bước 1. Tải bộ cài từ GitHub
1. Trên máy chính, mở **Edge**, vào: `https://github.com/huynhbkhanhtrinhyt-max/livestream-nha-tho/blob/main/scripts/Cai-dat.cmd`
2. Bấm nút **⤓ Download raw file** (Tải tệp gốc), góc phải phía trên khung chữ.
   - ✓ Thấy: `Cai-dat.cmd` trong thư mục **Downloads** (Tải xuống).
   - ⚠ Edge báo "có thể gây hại": bấm **…** → **Keep** (Giữ lại). Không thấy Keep: bấm **Show more** (Hiện thêm) → **Keep anyway**.

> Người kỹ thuật đã có Git: `git clone --branch main https://github.com/huynhbkhanhtrinhyt-max/livestream-nha-tho.git C:\LiveStream` rồi bấm đúp `C:\LiveStream\scripts\Cai-dat.cmd`. Phải đúng thư mục `C:\LiveStream`, đúng nhánh **main**.

## Bước 2. Chạy bộ cài
1. **Tắt OBS** nếu đang mở. Bấm đúp `Cai-dat.cmd`.
   - ⚠ "Windows protected your PC" (Windows đã bảo vệ PC của bạn): bấm **More info** (Thông tin thêm) → **Run anyway** (Vẫn chạy).
   - Windows hỏi quyền: bấm **Yes** (Có).
2. Cửa sổ **Cài đặt Live Nhà Thờ** (có logo nhà thờ) tự chạy 8 bước (10–20 phút, cần internet): cài Git, Node.js, OBS → tải phần mềm về `C:\LiveStream` → MediaMTX, FFmpeg → chuẩn bị màn hình điều khiển → mở tường lửa → bật OBS WebSocket → tạo biểu tượng.
3. ✓ Thấy: **Đã cài xong** + **Link xem live** (vd `http://192.168.1.10`). Ghi lại link, bấm **Đóng**.
4. ✓ Có biểu tượng **Live Nhà Thờ** (logo nhà thờ) ở 2 chỗ: Desktop và thư mục `C:\LiveStream` (dự phòng khi lỡ xoá ngoài Desktop).
   - ⚠ Không thấy trên Desktop: bấm chuột phải ra Desktop → **Refresh** (Làm mới). Vẫn không có thì dùng biểu tượng trong `C:\LiveStream`.
   - ⚠ Mất cả 2 chỗ: bấm đúp `C:\LiveStream\scripts\Cai-dat.cmd` để tạo lại.
5. ⚠ Có chữ đỏ: chụp màn hình gửi anh Daniel (nhật ký ở `C:\LiveStream\logs\cai-dat.log`).

## Bước 3. OBS Studio
Bộ cài tự cài OBS. Cài tay thì tải ở trang chính thức: **https://obsproject.com/download** (bản Windows). Cần **OBS 30 trở lên** (bản cũ không có WHIP).

Mở OBS. Lần đầu OBS hiện **Auto-Configuration Wizard** (Trình hướng dẫn cấu hình): bấm **Cancel** (Huỷ).

### 3.1 Settings (Cài đặt) → Stream (Luồng)
1. Bấm **Settings** (góc dưới bên phải) → cột trái **Stream**.
2. **Service** (Dịch vụ): **WHIP** · **Server** (Máy chủ): `http://127.0.0.1:8889/live/whip` · **Bearer Token**: để trống.
   - ⚠ Không có WHIP trong danh sách: OBS cũ hơn 30. Bấm **Help** (Trợ giúp) → **Check For Updates** (Kiểm tra cập nhật), hoặc tải lại ở link trên.

### 3.2 Settings → Output (Đầu ra): trễ thấp nhất
1. **Output Mode** (Chế độ đầu ra): **Advanced** (Nâng cao) → tab **Streaming**.
2. **Video Encoder** (Bộ mã hoá), chọn theo thứ tự ưu tiên:
   - Có **NVIDIA NVENC H.264** → chọn, làm bước 3.
   - Không có (máy không có card NVIDIA) mà có **QuickSync H.264** → chọn, làm bước 4.
   - Không có cả hai → **x264**, làm bước 5.
   - ⚠ Chỉ thấy NVENC **HEVC** hoặc **AV1**: không chọn (TV không xem được). Chọn bản **H.264**.
   - Lỡ để **x264** trên máy có card NVIDIA: lần sau bấm đúp biểu tượng **Live Nhà Thờ**, phần mềm tự đổi sang NVENC H.264.
3. NVENC H.264: **Rate Control** CBR · **Bitrate** 3500 Kbps · **Keyframe Interval** 2 s · **Preset** P4: Medium · **Tuning** Ultra Low Latency · **Multipass Mode** Disabled · **Profile** baseline · bỏ tick **Look-ahead** và **Psycho Visual Tuning** · **Max B-frames** 0.
4. QuickSync H.264: **Rate Control** CBR · **Bitrate** 3500 Kbps · **Keyframe Interval** 2 s · **Profile** baseline · **Latency** Ultra-low · **B-frames** 0 (ô nào không có thì bỏ qua).
5. x264: **Rate Control** CBR · **Bitrate** 3500 Kbps · **Keyframe Interval** 2 s · **CPU Usage Preset** veryfast · **Profile** baseline · **Tune** zerolatency · **x264 Options** để trống.
   - x264 không có ô "Tuning" hay "B-frames": bình thường, Tune = zerolatency đã tắt B-frames.
6. ✓ Không ô nào báo đỏ. Bấm **Apply** (Áp dụng).

### 3.3 Settings → Video, Audio, Advanced
1. **Video**: **Base (Canvas) Resolution** 1920x1080 · **Output (Scaled) Resolution** 1280x720 (máy mạnh thì 1920x1080) · **Common FPS Values** 30.
2. **Audio** (Âm thanh): **Sample Rate** 48 kHz.
3. **Advanced** (Nâng cao): mục **Stream Delay** (Trì hoãn luồng) **bỏ tick Enable**.
4. Bấm **OK**. Bước 3.1–3.3 làm khi đang phát thì phải **DỪNG PHÁT** rồi **BẮT ĐẦU PHÁT** lại.

### 3.4 Nguồn hình, tiếng và cảnh
1. Khung **Scenes** (Cảnh) → **+**: tạo **Màn chờ**, **Camera 1**, **Camera 2**. Tên cảnh = chữ trên nút của màn hình điều khiển. Cảnh phụ (lồng vào cảnh khác) đặt tên bắt đầu bằng `_` để phần mềm không hiện nút.
2. Cảnh camera → khung **Sources** (Nguồn) → **+** → **Video Capture Device** (Thiết bị quay video) → chọn camera.
3. Chuột phải camera → **Properties** (Thuộc tính) → **Buffering** (Bộ đệm): **Disable** (Tắt). ✓ Hình vẫn hiện bình thường.
4. Tiếng mixer: **+** → **Audio Input Capture** (Thu âm đầu vào) → chọn soundcard. Hát to nhất thì đỉnh khoảng −10 dB, không chạm đỏ.
   - ⚠ Tiếng lệch hình: chuột phải nguồn tiếng → **Advanced Audio Properties** → **Sync Offset**.
5. Lời bài hát: bấm đúp biểu tượng **Live Nhà Thờ**, phần mềm tự thêm nguồn `Lời bài hát (tự động)` vào mọi cảnh. ✓ Khung **Sources** (Nguồn) của mọi cảnh có nguồn này ở dòng trên cùng.
   - Thêm cảnh mới hoặc nguồn mới sau này: phần mềm tự thêm và tự đưa nguồn này lên trên cùng, không cần làm gì.
   - ⚠ Đầu thẻ **Thiết bị trình chiếu** hiện khung vàng "OBS chưa có lớp trình chiếu…": bấm **Thêm vào OBS**.
   - ⚠ Không bật "Refresh browser when scene becomes active" cho nguồn này.
6. OBS WebSocket bộ cài đã bật sẵn. ⚠ Màn hình báo "Không kết nối được OBS": OBS → **Tools** (Công cụ) → **WebSocket Server Settings** → tick **Enable WebSocket server**, **Server Port** 4455, tick **Enable Authentication** → OK.
7. Đặt tên nguồn dễ hiểu: chuột phải nguồn → **Rename** (Đổi tên), vd `Camera bục giảng`, `YouTube`, `Slide HDMI`. ✓ Màn hình điều khiển hiện đúng tên này ở mục **Nguồn trong cảnh** (thẻ **Xem live**).
   - ⚠ Đổi tên nguồn card thu HDMI sau khi đã chọn nó ở thẻ **Thiết bị trình chiếu**: chọn lại ở ô **Hình HDMI trong OBS**.

### 3.5 Slide qua dây HDMI (nếu dùng bộ chia HDMI)
Cần: **bộ chia HDMI** (HDMI splitter, 1 vào 2 ra) + **card thu HDMI** cắm USB (USB capture card). Hình slide vào live gần như không trễ, không cần wifi.
1. Nối dây: laptop trình chiếu → cổng vào của bộ chia HDMI. Bộ chia: 1 dây ra **máy chiếu**, 1 dây vào **card thu HDMI**. Card thu cắm thẳng cổng USB của máy chính (không qua bộ chia USB).
2. OBS: chọn cảnh **Camera 1** (cảnh nào cũng được) → khung **Sources** (Nguồn) → **+** → **Video Capture Device** (Thiết bị quay video) → đặt tên `Slide HDMI` → **OK** → ô **Device** (Thiết bị): chọn card thu → **OK**.
   - ✓ Khung hình OBS thấy màn hình laptop trình chiếu.
   - ⚠ Khung đen: kiểm lại dây HDMI và nguồn điện của bộ chia (nếu có), rút cắm lại card thu rồi chọn lại ô **Device**.
3. Nguồn mới nằm trên cùng nên che camera: bấm hình con mắt cạnh `Slide HDMI` để ẩn. Phần mềm tự đưa hình slide lên live theo cách hiện chọn trên màn hình điều khiển.
4. Màn hình điều khiển: thẻ **Thiết bị trình chiếu** → ô **Nhận slide qua** ở góc thẻ: chọn **Dây HDMI (OBS)** → bấm **Cửa sổ nhỏ** → ô **Hình HDMI trong OBS**: chọn `Slide HDMI`.
   - ✓ OBS có thêm cảnh `_HDMI hình (tự động)`; mọi cảnh có thêm lớp cùng tên ngay dưới `Lời bài hát (tự động)`. Phần mềm tự tạo và tự quản: **không xoá, không sửa**. Chuyển sang **Mạng nội bộ** thì phần mềm tự gỡ hết.
   - Cách hiện và 2 cách lấy chữ cho Lời tự động: Hướng dẫn sử dụng mục 3.2.

### 3.5b Chiếu slide ngay trên máy chính (không có laptop trình chiếu)
1. Cắm máy chiếu vào máy chính → **Windows + P** → **Extend** (Mở rộng). Không có máy chiếu thì bỏ qua bước 1 và 2, slide vẫn lên live.
2. PowerPoint: tab **Slide Show** (Trình chiếu) → **Monitor** (Màn hình): chọn máy chiếu → bỏ dấu tick **Use Presenter View** (Dùng Chế độ xem Diễn giả).
3. FreeShow (nếu dùng): **Settings** (Cài đặt) → **Connection** (Kết nối) → bật **API**, để trống mật khẩu (cần cho bảng slide và nút **Trước** / **Sau**). Chưa bật thì ở bước 4 bấm **Chỉnh giúp FreeShow** trong thẻ, máy tự bật. Tab **Stage** (Sân khấu) vẫn cần 1 layout không mật khẩu (Bước 4).
   - Máy không có máy chiếu: nút **Chỉnh giúp FreeShow** cũng tự đặt lại chỗ cửa sổ chiếu. Bản cài đặt cũ của FreeShow được giữ ở `data/sao-luu-freeshow`.
4. Màn hình điều khiển: thẻ **Thiết bị trình chiếu** → **Máy này** → **Toàn màn hình** → bắt đầu chiếu.
   - ✓ Khung **Xem live** có slide. OBS tự có cảnh `_HDMI hình (tự động)` với nguồn `_Màn hình máy chiếu (tự động)` (máy 1 màn hình có thêm `_Cửa sổ trình chiếu (tự động)`): **không xoá, không sửa**.
   - ⚠ Máy có từ 3 màn hình: chọn đúng ở ô **Máy chiếu là màn hình**.
- Cách dùng trong lễ: Hướng dẫn sử dụng mục 3.3.

### 3.6 Chiếu video YouTube (cửa sổ Chrome)
1. Máy chính cần **Google Chrome** (tải ở https://www.google.com/chrome).
2. Màn hình điều khiển: thẻ **Xem live** → **Mở Chrome cho live**. ✓ Mở 1 cửa sổ Chrome riêng (hồ sơ riêng, không đụng Chrome thường) vào trang YouTube. Đóng các cửa sổ Chrome khác.
3. Không cần thêm nguồn trong OBS (từ 22/12): nút tự thêm nguồn `Chrome cho live` vào cảnh đang phát, **đang ẩn**, co vừa khung hình.
   - ✓ OBS: cảnh đó có nguồn `Chrome cho live` (Window Capture, **Capture Method** (Cách chụp) **Modern (WGC)**, Window: `[chrome.exe]: YouTube - Google Chrome`). Màn hình điều khiển: **Nguồn trong cảnh** có nút **Chrome cho live**.
   - Tiếng YouTube: OBS đang thu **Desktop Audio** (Âm thanh máy tính) thì tiếng đi qua đó; không có hoặc đang tắt tiếng thì nguồn tự bật **Capture Audio** (Thu tiếng cửa sổ).
   - ⚠ Khung đen / chụp nhầm cửa sổ: đóng Chrome thường rồi bấm lại **Mở Chrome cho live**.
4. Lúc cần chiếu: màn hình điều khiển → **Nguồn trong cảnh** → **Chrome cho live** (Hướng dẫn sử dụng mục 3.1).
- Nguồn `YouTube` / `Window Capture` thêm tay theo bản cũ vẫn dùng được; muốn gọn thì xoá trong OBS.

## Bước 4. FreeShow (laptop trình chiếu)
1. Tải ở trang chính thức: **https://freeshow.app** → **Download** (Windows). Cần **1.6.4 trở lên** (đã thử 1.6.8).
2. Laptop bắt **cùng wifi chính** với máy chính. Lần đầu Windows hỏi tường lửa cho FreeShow: tick cả 2 ô rồi bấm **Allow access** (Cho phép).
3. **Settings** (Cài đặt, bánh răng) → **Other** (Khác) → bật **Disable hardware acceleration** (Tắt tăng tốc phần cứng) → **tắt hẳn FreeShow** (nút X góc trên phải) rồi mở lại. Chưa mở lại thì tuỳ chọn chưa có tác dụng.
   - Vì sao: không bật thì màn chiếu HDMI bị **đen** khi có mục Output window (bước 5). Bật thì máy chiếu vẫn có hình, máy live nhận slide sau khoảng 0,5 giây.
   - Đổi lại: hiệu ứng chuyển slide có thể kém mượt hơn một chút. Máy yếu thấy giật thì chọn cách hiện **Lời tự động** (không cần Output window) và tắt lại tuỳ chọn này.
   - ⚠ Không thấy tuỳ chọn trong **Other**: FreeShow cũ, cập nhật lên bản mới nhất.
4. Tab **Stage** (Sân khấu) → **+ New layout** (góc dưới trái) → **không đặt Password** cho layout này. Cột trái đã có sẵn 1 layout không mật khẩu thì dùng luôn layout đó.
5. Trong layout đó: nút tròn **+** (góc dưới phải) → **Output window** (Cửa sổ hình chiếu). ✓ Khung slide hiện trong layout Stage.
   - Bước này cần cho kiểu hiện **Cửa sổ nhỏ** và **Toàn màn hình** (máy live lấy ảnh slide). Chỉ dùng **Lời tự động** thì không cần.
   - ⚠ Không thấy Output window (bản cũ ghi **Current output**): FreeShow cũ hơn 1.6.4 → cập nhật. Tạm thời vẫn dùng được kiểu **Lời tự động**.
6. ✓ Trên màn hình điều khiển, thẻ **Thiết bị trình chiếu** có tên laptop trong vòng 1 phút. Muốn nhanh: bấm **Tìm máy FreeShow**.
   - ⚠ Dòng máy ghi "Cần mở khoá": bỏ Password của layout Stage.

## Bước 5. PowerPoint (laptop trình chiếu, nếu dùng)
1. Trên màn hình điều khiển, thẻ **Thiết bị trình chiếu** → bấm **Mạng nội bộ** → rê chuột vào dấu **?** cạnh tên thẻ → **PowerPoint** → mở link `http://<IP máy chính>/live-powerpoint.cmd` trên laptop → tải về.
2. Bấm đúp **Live-PowerPoint.cmd** (⚠ "Windows protected your PC" → **More info** → **Run anyway**). Lần đầu nhập mã PIN.
3. ✓ Hiện cửa sổ **Trình chiếu PowerPoint** có logo, ghi **Đã kết nối máy người vận hành**. Cửa sổ này chỉ để biết đã nối; lấy lời hay lấy slide do người vận hành chọn ở máy chính.
4. Chiếu PowerPoint như thường (F5). ✓ Cửa sổ ghi **PowerPoint đang chiếu slide …** và người vận hành đang lấy gì. Bấm **Thu nhỏ** cho gọn, đừng bấm **Ngừng gửi** khi chưa xong lễ.
   - ⚠ Laptop còn file cũ (hiện cửa sổ đen): vẫn dùng được, nhưng nên tải lại file mới theo bước 1.

## Bước 6. Thử và đo độ trễ
1. Bấm đúp biểu tượng **Live Nhà Thờ** (logo nhà thờ) trên Desktop → ✓ màn hình điều khiển mở thành cửa sổ riêng, OBS mở thu nhỏ ở góc dưới phải.
2. Menu ☰ → **Cài đặt**: dán stream key YouTube/Facebook → **LƯU**. Chữ màn chờ sửa ở thẻ **Màn chờ trên TV** (dưới thẻ Chữ chạy) → **Sửa màn chờ** → **LƯU**.
3. Bấm **BẮT ĐẦU PHÁT**. Trên TV/laptop tầng khác mở link xem live → nhập tên → **XEM LIVE**.
4. Đo trễ: mở đồng hồ bấm giờ (Stopwatch) trên điện thoại, đưa trước camera, chụp 1 ảnh có cả điện thoại và TV. Trễ = số trên điện thoại − số trên TV.
   - ✓ Dưới 0,5 giây là tốt. ⚠ Trên 1 giây: xem lại bước 3.2–3.4 (Buffering, Stream Delay), TV nên cắm dây mạng.

## Cập nhật phần mềm
- Cách 1 (trên màn hình điều khiển, máy chính): menu ☰ → **Cài đặt** → mục **Cập nhật phần mềm** → **CẬP NHẬT HỆ THỐNG LIVE** → **Cập nhật ngay**. Mất 2–5 phút, hệ thống và OBS tự tắt rồi tự bật lại, phần mềm tự mở lại.
- Cách 2 (màn hình điều khiển lỗi): mở thư mục `C:\LiveStream\scripts`, bấm đúp **Cap-nhat.cmd**. Xong thì bấm đúp biểu tượng **Live Nhà Thờ**.
- Đang phát sóng thì không cập nhật được. Phần mềm không bao giờ tự cập nhật.
- ✓ Máy cài trước 21/12/2026: cập nhật xong, biểu tượng **BẬT HỆ THỐNG LIVE** trên Desktop tự đổi thành **Live Nhà Thờ** (logo nhà thờ).

## Internet yếu: cho Facebook/YouTube đi qua 4G (người kỹ thuật)
1. Cắm điện thoại vào máy chính bằng cáp USB, bật **USB tethering** (Chia sẻ Internet qua USB). Máy chính **vẫn cắm dây** mạng nhà thờ.
2. Mở **PowerShell**: `powershell -ExecutionPolicy Bypass -File C:\LiveStream\scripts\uu-tien-4g.ps1 on` → bấm **Yes**.
3. ✓ Dòng xanh "Internet: tốt, đang đi qua …". Xong lễ (điện thoại còn cắm): chạy lại lệnh với `off`.

## Nếu… thì…
| Nếu | Thì |
|---|---|
| Bộ cài báo "Đã có thư mục C:\LiveStream nhưng không phải bản tải bằng Git" | Đổi tên thư mục đó (vd `LiveStream-cu`) rồi bấm đúp lại `Cai-dat.cmd` |
| Bấm đúp Live Nhà Thờ, cửa sổ ghi "Cần đóng 1 phần mềm khác" | Bấm **Đóng phần mềm đó** (nó hỏi lưu thì chọn Lưu). Báo cổng bị Windows giữ: mở `C:\LiveStream\.env`, thêm dòng `PORT=3000` |
| Không thấy biểu tượng Live Nhà Thờ (logo nhà thờ) trên Desktop | Chuột phải ra Desktop → **Refresh**. Vẫn không có: dùng biểu tượng trong `C:\LiveStream`, hoặc bấm đúp lại `Cai-dat.cmd` |
| Cập nhật xong, Desktop vẫn có biểu tượng tên cũ BẬT HỆ THỐNG LIVE | Biểu tượng cũ vẫn bấm được như thường. Muốn đổi: chuột phải ra Desktop → **Refresh**; vẫn còn thì bấm đúp lại `Cai-dat.cmd` |
| Tầng khác không mở được link | Laptop đó chạy `ping <IP máy chính>`. Không ping được: xem lại Bước 0 mục 4 |
| Không tìm thấy OBS | Cài OBS ở https://obsproject.com/download vào chỗ mặc định, hoặc báo anh Daniel đặt `OBS_PATH` trong `.env` |
| Máy chiếu HDMI đen khi dùng FreeShow | Làm lại Bước 4 mục 3 (Disable hardware acceleration), nhớ **tắt hẳn FreeShow rồi mở lại** |
