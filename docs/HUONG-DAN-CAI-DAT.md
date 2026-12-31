# Hướng dẫn cài đặt Live Nhà Thờ

Làm **1 lần duy nhất**, trên **máy chính** (máy cắm camera). Cần có internet.

| Phần A. Ai cũng phải làm | |
|---|---|
| [A1. Chuẩn bị máy](#a1-chuẩn-bị-máy) | Cắm dây, tắt chế độ ngủ |
| [A2. Tải bộ cài](#a2-tải-bộ-cài) | Tải 1 file về máy |
| [A3. Chạy bộ cài](#a3-chạy-bộ-cài) | Bấm đúp, rồi chờ 10–20 phút |
| [A4. Chỉnh OBS](#a4-chỉnh-obs) | Bấm theo ảnh |
| [A5. Chạy thử](#a5-chạy-thử) | Xem thử trên điện thoại |

> **Xong phần A là dùng được.** Phần B chỉ làm khi có đúng món đó.

**Phần B. Chỉ làm nếu có:**

- [B1. FreeShow ở laptop khác](#b1-freeshow-ở-laptop-khác)
- [B2. PowerPoint ở laptop khác](#b2-powerpoint-ở-laptop-khác)
- [B3. FreeShow ngay trên máy chính](#b3-freeshow-ngay-trên-máy-chính)
- [B4. Slide qua dây HDMI](#b4-slide-qua-dây-hdmi)
- [B5. Thêm camera, chiếu YouTube, cho máy chạy mượt](#b5-thêm-camera)
- [B6. TV không vào được link (chỉnh router)](#b6-tv-không-vào-được-link)
- [B7. Internet yếu, dùng 4G](#b7-internet-yếu-dùng-4g)
- [Bị lỗi thì làm gì?](#bị-lỗi-thì-làm-gì)

Cài xong, cách dùng mỗi buổi lễ: [Hướng dẫn sử dụng](HUONG-DAN-SU-DUNG.md). Bản in có ảnh: [PDF](pdf/Huong-dan-Cai-dat.pdf). Mã PIN: hỏi anh Daniel.

<!-- trang -->
## A1. Chuẩn bị máy

1. Máy tính **Windows 10 hoặc 11**, Core i5 đời 8 trở lên, RAM 8 GB trở lên.
2. Cắm **dây mạng** từ router vào máy. Không có dây thì bắt **wifi chính**.
3. Cắm **camera** và **dây tiếng từ mixer** vào cổng USB của máy. Cắm thẳng, không qua bộ chia.
4. Tắt chế độ ngủ: **Settings** (Cài đặt) → **System** (Hệ thống) → **Power** (Nguồn). Chọn **Never** (Không bao giờ) ở mọi ô.

## A2. Tải bộ cài

1. Mở **Edge**, vào link này:

   [github.com/huynhbkhanhtrinhyt-max/livestream-nha-tho/blob/main/scripts/Cai-dat.cmd](https://github.com/huynhbkhanhtrinhyt-max/livestream-nha-tho/blob/main/scripts/Cai-dat.cmd)

   - Khỏi gõ: nhờ anh Daniel gửi link qua Zalo, rồi bấm vào.
2. Bấm nút tải về (số 1).

   <img src="pdf/_nguon/anh/github-tai-cai-dat-cat.png" width="560" alt="Nút tải file Cai-dat.cmd">
3. Edge hỏi thì bấm **···**, rồi **Keep** (Giữ).

   <img src="pdf/_nguon/anh/cd-win-1-edge.png" width="320" alt="Edge hỏi có giữ file không">

   - ✓ Trong thư mục **Downloads** (Tải xuống) có file `Cai-dat.cmd`.
   - ✗ Không thấy **Keep**: bấm **Show more** (Hiện thêm), rồi **Keep anyway** (Vẫn giữ).

<!-- trang -->
## A3. Chạy bộ cài

1. Bấm đúp file `Cai-dat.cmd`.
2. Hiện khung xanh: bấm **More info** (Thông tin thêm), rồi **Run anyway** (Vẫn chạy).

   <img src="pdf/_nguon/anh/cd-win-2-xanh.png" width="320" alt="Khung xanh của Windows">
3. Windows hỏi quyền: bấm **Yes** (Có).

   <img src="pdf/_nguon/anh/cd-win-3-quyen.png" width="320" alt="Windows hỏi quyền">
4. Chờ **10–20 phút**. Máy tự cài hết, không phải bấm gì. Đừng tắt cửa sổ.

   <img src="pdf/_nguon/anh/cua-so-cai-xong.png" width="360" alt="Cửa sổ Đã cài xong">

   - ✓ Hiện **Đã cài xong**. **Ghi link lại** (link của máy mình, không phải link trong ảnh), rồi bấm **Đóng**.
   - ✓ Trên màn hình có biểu tượng **Live Nhà Thờ** hình nhà thờ.
   - ✗ Có chữ đỏ: chụp màn hình gửi anh Daniel.

<!-- trang -->
## A4. Chỉnh OBS

OBS là phần mềm lấy hình từ camera. Bộ cài đã cài sẵn. Chỉ chỉnh 1 lần.

### Bước 1. Mở OBS

1. Bấm đúp biểu tượng **OBS Studio** trên màn hình.
2. Hiện hộp này thì bấm **Cancel** (Hủy).

   <img src="pdf/_nguon/anh/cd-obs-1-cancel.png" width="320" alt="Hộp Auto-Configuration Wizard, nút Cancel">
3. Bấm **Settings** (Thiết đặt), góc dưới bên phải.

   <img src="pdf/_nguon/anh/cd-obs-2-chinh.png" width="420" alt="Màn hình chính OBS, nút Settings">

<!-- trang -->
### Bước 2. Chỗ gửi hình

1. Bấm **Stream** (Luồng). Ô **Service** (Dịch vụ): chọn **WHIP**.

   <img src="pdf/_nguon/anh/cd-obs-3-stream.png" width="560" alt="OBS Settings, mục Stream">
2. Hiện câu hỏi thì bấm **Yes** (Có).

   <img src="pdf/_nguon/anh/cd-obs-3-opus.png" width="320" alt="OBS hỏi đổi sang Opus, bấm Yes">
3. Ô **Server** (Máy chủ), chép đúng dòng này vào:

   `http://127.0.0.1:8889/live/whip`

   - Ô **Bearer Token** để trống. Khoan bấm OK, làm tiếp bước 3.
   - ✗ Không có **WHIP** trong danh sách: OBS cũ quá. Tải bản mới ở [obsproject.com/download](https://obsproject.com/download).

<!-- trang -->
### Bước 3. Nén hình

1. Bấm **Output** (Đầu ra), số 1. Ô số 2: chọn **Advanced** (Nâng cao).
2. Sửa **đúng 4 ô**, số 3 tới số 6. Ô khác để nguyên.

   | Số | Ô | Điền |
   |---|---|---|
   | 3 | **Bitrate** (Tốc độ bit) | `3500` |
   | 4 | **Keyframe Interval** (Khoảng thời gian giữa các khung chính) | `2` |
   | 5 | **Profile** (Hồ sơ) | `baseline` |
   | 6 | **Tune** (Điều chỉnh) | `zerolatency` |
3. Bấm **OK** (Đồng ý), số 7.

   <img src="pdf/_nguon/anh/cd-obs-4-output.png" width="620" alt="OBS Settings, mục Output, 4 ô phải sửa">

   - Ô **Video Encoder** để **x264**. Máy có card NVIDIA thì phần mềm tự đổi sang card cho nhẹ máy.

<!-- trang -->
### Bước 4. Thêm camera

1. Ở khung **Sources** (Nguồn), bấm dấu **+**.

   <img src="pdf/_nguon/anh/cd-obs-5-cong.png" width="150" alt="Dấu + ở khung Sources">
2. Chọn **Video Capture Device** (Thiết bị quay video), số 1. Rồi bấm **Add a new…**, số 2.

   <img src="pdf/_nguon/anh/cd-obs-5-them.png" width="420" alt="Hộp Add Source">
3. **Device** (Thiết bị), số 1: chọn camera. Kéo xuống **Buffering** (Bộ đệm), số 2: chọn **Disable** (Tắt). Bấm **OK**.

   <img src="pdf/_nguon/anh/cd-obs-6-camera.png" width="380" alt="Chọn camera và tắt Buffering">

   - ✓ Khung lớn của OBS có hình camera.
   - Đặt tên cho dễ nhớ: bấm chuột phải vào tên, chọn **Rename** (Đổi tên), gõ ví dụ `Camera bục giảng`.

<!-- trang -->
### Bước 5. Chọn tiếng

1. Ở khung **Audio Mixer**, bấm mũi tên cạnh **Mic/Aux** (số 1), chọn **Properties** (Thuộc tính), số 2.

   <img src="pdf/_nguon/anh/cd-obs-7-mic.png" width="520" alt="Menu của Mic/Aux">
2. **Device** (Thiết bị): chọn **đường tiếng từ mixer** (thường có chữ USB Audio). Bấm **OK**.
   - ✓ Có người nói thì vạch xanh ở **Mic/Aux** nhảy lên.
   - ✗ Để nguyên **Default** thì live có thể lấy nhầm micro của laptop.
3. Đóng OBS.

## A5. Chạy thử

1. Bấm đúp biểu tượng **Live Nhà Thờ**. Chờ dòng **OBS đã sẵn sàng**.

   <img src="pdf/_nguon/anh/icon-live-nha-tho.png" width="100" alt="Biểu tượng Live Nhà Thờ">
2. Bấm **BẮT ĐẦU PHÁT**.
3. Lấy điện thoại **cùng wifi**, mở link đã ghi ở bước A3, bấm **XEM LIVE**.
   - ✓ Điện thoại có hình camera. **Cài xong rồi!**
   - ✗ Điện thoại không mở được link: làm [mục B6](#b6-tv-không-vào-được-link).
4. Bấm **DỪNG PHÁT**.

<!-- trang -->
## B1. FreeShow ở laptop khác

1. Trên laptop đó, tải FreeShow ở [freeshow.app](https://freeshow.app) và cài.
2. Mở lần đầu: bấm **Get started!**, rồi bấm **Skip** ở góc dưới phải.

   <img src="pdf/_nguon/anh/cd-fs-1-welcome.png" width="320" alt="Hộp Welcome to FreeShow">
3. Windows hỏi tường lửa: tick hết các ô, bấm **Allow access** (Cho phép).
4. Bắt **cùng wifi** với máy chính. Xong!
   - ✓ Trên máy chính, thẻ **Thiết bị trình chiếu** có tên laptop đó.

**Muốn hiện cả slide** (Cửa sổ nhỏ, Toàn màn hình) thì làm thêm. Chỉ cần lời bài hát thì khỏi.

1. Bấm bánh răng (1) → **Other** (Khác) (2) → bật **Disable hardware acceleration** (Tắt tăng tốc phần cứng) (3).

   <img src="pdf/_nguon/anh/cd-fs-3-other.png" width="560" alt="FreeShow, Settings, Other">
2. **Tắt hẳn FreeShow rồi mở lại.** Không làm bước này thì máy chiếu bị đen.
3. Bấm **Stage** (Sân khấu) (1) → dấu **+** (2) → **Output window** (Cửa sổ đầu ra) (3).

   <img src="pdf/_nguon/anh/cd-fs-2-stage.png" width="280" alt="FreeShow, Stage, Output window">

<!-- trang -->
## B2. PowerPoint ở laptop khác

1. Trên laptop đó, mở Edge, gõ link xem live rồi thêm `/live-powerpoint.cmd` ở cuối. Ví dụ: `http://192.168.1.10/live-powerpoint.cmd`
2. Bấm đúp file vừa tải. Khung xanh hiện ra thì bấm **More info**, rồi **Run anyway**.
3. Nhập **mã PIN**. Chỉ hỏi lần đầu.

   <img src="pdf/_nguon/anh/laptop-powerpoint.png" width="320" alt="Cửa sổ Trình chiếu PowerPoint đã nối">

   - ✓ Hiện **Đã kết nối máy người vận hành**. Bấm **Thu nhỏ**, rồi chiếu PowerPoint như thường.
   - Mỗi buổi lễ nhớ bấm đúp lại file này.

## B3. FreeShow ngay trên máy chính

1. Cài FreeShow như [B1](#b1-freeshow-ở-laptop-khác), bước 1 và 2.
2. Trong Live Nhà Thờ, thẻ **Thiết bị trình chiếu**: chọn **Máy này**, rồi bấm **Chỉnh giúp FreeShow**. Máy tự chỉnh hết.

   <img src="pdf/_nguon/anh/sd-slide-freeshow.png" width="440" alt="Nút Chỉnh giúp FreeShow">

   - ✓ Khoảng 10 giây sau có bảng slide.
   - Dùng **PowerPoint** trên máy chính: chép file vào **Documents** (Tài liệu) → **Powerpoint**, không phải chỉnh gì. Riêng máy có máy chiếu: trong PowerPoint vào **Slide Show** (Trình chiếu), bỏ tick **Use Presenter View** (Dùng Chế độ xem Diễn giả).

<!-- trang -->
## B4. Slide qua dây HDMI

Cần mua: **bộ chia HDMI** (1 vào 2 ra) và **card thu HDMI** cắm USB.

1. Cắm dây: laptop → bộ chia. Từ bộ chia: 1 dây ra **máy chiếu**, 1 dây vào **card thu**. Card thu cắm vào máy chính.
2. Trong OBS, thêm card thu **y như thêm camera** ở [Bước 4 phần A4](#bước-4-thêm-camera). Đổi tên thành `Slide HDMI`.
3. Bấm **con mắt** cạnh tên `Slide HDMI` để ẩn nó đi.
4. Trong Live Nhà Thờ, làm theo số trong ảnh:

   <img src="pdf/_nguon/anh/sd-slide-hdmi.png" width="520" alt="Chọn Dây HDMI và nguồn Slide HDMI">

   - ✓ Khung **Xem live** có slide.
   - ✗ Đen: rút card thu, cắm lại. Xem bộ chia có điện chưa.
   - Trong OBS có thêm các dòng tên bắt đầu bằng `_`. **Đừng xoá.**

## B5. Thêm camera

1. Cắm camera. Trong Live Nhà Thờ, thẻ **Xem live**, bấm nút **Camera**.
2. Bấm **Thêm** cạnh tên camera.
   - ✓ Có thêm tên camera đó để bấm.
   - ✗ Không thấy tên: rút ra cắm lại, bấm **Tìm lại**.

**Chiếu YouTube:** cài Google Chrome ở [google.com/chrome](https://www.google.com/chrome). Xong, không phải chỉnh gì.

**Muốn hình nét hơn** (máy có card NVIDIA): OBS → **Settings** (Thiết đặt) → **Video** → **Output (Scaled) Resolution** (Độ phân giải đầu ra): chọn `1920x1080` → **OK**.

**Cho máy chạy mượt:** trong Live Nhà Thờ, bấm **☰** → **Cài đặt**, xem ô này đang **Bật**. Phần mềm tự xem máy mạnh hay yếu rồi giảm video 4K cho vừa.

<img src="pdf/_nguon/anh/sd-video-nang.png" width="400" alt="Ô Tự giảm video nặng cho máy mượt">

<!-- trang -->
## B6. TV không vào được link

Nhờ người rành mạng chỉnh router:

1. Cho TV và máy chính vào **cùng 1 wifi**. Đừng dùng wifi khách.
2. Tắt mục chặn các máy thấy nhau (**client isolation**, có router ghi **AP isolation**).
3. Giữ cố định địa chỉ của máy chính (**DHCP reservation**), để link không đổi.
4. Tầng nào có router riêng thì chuyển router đó sang **AP mode**.

## B7. Internet yếu, dùng 4G

Chỉ dành cho Facebook, YouTube. TV trong nhà thờ không cần internet.

1. Cắm điện thoại vào máy chính bằng dây USB, bật **USB tethering** (Chia sẻ Internet qua USB). **Vẫn cắm dây mạng** nhà thờ.
2. Mở **PowerShell**, dán dòng này rồi bấm **Enter**, bấm **Yes**:

   `powershell -ExecutionPolicy Bypass -File C:\LiveStream\scripts\uu-tien-4g.ps1 on`

   - ✓ Có dòng xanh **Internet: tốt**.
   - Xong lễ: dán lại dòng đó, đổi chữ `on` thành `off`.

<!-- trang -->
## Bị lỗi thì làm gì?

| Thấy gì | Làm gì |
|---|---|
| Bộ cài báo đã có thư mục `C:\LiveStream` | Đổi tên thư mục đó thành `LiveStream-cu`, bấm đúp lại `Cai-dat.cmd` |
| Không thấy biểu tượng **Live Nhà Thờ** | Mở `C:\LiveStream`, trong đó có 1 cái. Mất cả hai: bấm đúp lại `Cai-dat.cmd` |
| **Cần đóng 1 phần mềm khác** | Bấm **Đóng phần mềm đó** |
| **Máy đang thiếu phần mềm** | Bấm **CÀI TỰ ĐỘNG** |
| **Không kết nối được OBS** | OBS → **Tools** (Công cụ) → **WebSocket Server Settings** (Cài đặt máy chủ WebSocket): tick **Enable WebSocket server** (Bật máy chủ WebSocket), cổng `4455`, tick **Enable Authentication** (Bật xác thực), bấm **OK** |
| Bấm **BẮT ĐẦU PHÁT** mà không có hình | Làm lại [Bước 2](#bước-2-chỗ-gửi-hình) và [Bước 3](#bước-3-nén-hình) của phần A4 |
| TV chậm hơn 1 giây | Xem lại **Buffering** đã **Disable** chưa. TV nên cắm dây mạng |
| Máy chiếu đen khi dùng FreeShow | [B1](#b1-freeshow-ở-laptop-khác): bật **Disable hardware acceleration**, tắt hẳn FreeShow rồi mở lại |

**Vẫn không được:** chụp màn hình (phím **Windows + Shift + S**) gửi anh Daniel.
