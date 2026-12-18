# Hướng dẫn sử dụng (cho người vận hành)

> Ảnh chụp màn hình sẽ bổ sung sau buổi chạy thử 20/12. Mã PIN: hỏi anh Daniel.

## Cấu hình tối thiểu để chạy mượt (kiểm 1 lần lúc cài đặt)

### Máy chính (phòng nhóm chính: chạy OBS và máy chủ live)
Việc nặng nhất là OBS nén hình. Các phần khác (máy chủ, chuyển tiếng, phát Facebook/YouTube) chỉ dùng vài % CPU.

| | Tối thiểu (phát 1280×720) | Nên có (phát 1920×1080 mượt) |
|---|---|---|
| Hệ điều hành | Windows 10 64-bit (bản 1809 trở lên) | Windows 11 64-bit |
| Bộ xử lý (CPU) | Intel Core i5 đời 8 hoặc AMD Ryzen 5, 4 nhân 8 luồng | Intel Core i5 đời 10 / AMD Ryzen 5 3600 trở lên, 6 nhân |
| Card hình | Card có sẵn trong máy (Intel UHD 620 trở lên, có QuickSync) | NVIDIA GTX 1650 / RTX trở lên (có NVENC) |
| RAM | 8 GB | 16 GB |
| Ổ cứng | SSD, còn trống 10 GB | SSD, còn trống 20 GB |
| Mạng | Cổng mạng dây (LAN); không có thì wifi 5 GHz, khoảng 4–5 TV trở xuống | Cổng mạng dây 1 Gbps |
| Cổng USB | Mỗi camera 1 cổng **USB 3.0** riêng (cổng màu xanh), thêm 1 cổng cho soundcard | |
| Màn hình | 1366×768 | 1920×1080 |
| Internet (chỉ khi phát Facebook/YouTube) | Tốc độ tải lên ổn định **≥ 5 Mbps** | ≥ 10 Mbps (phát cả Facebook lẫn YouTube) |

Phần mềm: **OBS Studio 30 trở lên** (bản cũ hơn không có WHIP), **Microsoft Edge** (có sẵn trên Windows). Node.js, FFmpeg, MediaMTX do bộ cài tự cài.

### Điện thoại của người vận hành (nếu điều khiển hoặc đi kiểm tra bằng điện thoại)
- Android 9 trở lên dùng **Chrome bản mới**, hoặc iPhone cập nhật **iOS 16.4 trở lên** (iPhone 8 trở về sau) dùng Safari.
- Bắt **wifi chính** của nhà thờ (cùng mạng với máy chính). Không dùng 4G hay wifi khách: sẽ không vào được trang.
- Pin còn trên 50%, hoặc cắm sạc.

### Máy xem live (TV, laptop, điện thoại)
- Laptop cắm TV bằng dây HDMI: Windows 10 trở lên, **Edge hoặc Chrome bản mới**. Đây là cách chắc chắn nhất.
- Smart TV: cần có trình duyệt web. TV đời càng mới càng tốt (Samsung, LG từ khoảng 2019). Mở trang `/kiem-tra` trên TV để biết TV có xem được không. Không được thì dùng laptop + HDMI.
- Mỗi máy xem dùng khoảng **4 Mbps** mạng nội bộ. Wifi chỗ đó yếu thì cắm dây mạng.

### Mẹo để máy chính chạy mượt
1. Laptop: **cắm sạc**. Chọn chế độ nguồn **Hiệu suất cao nhất** (Cài đặt → Hệ thống → Nguồn → Chế độ nguồn).
2. Tắt chế độ ngủ và tắt màn hình: chọn **Không bao giờ**.
3. **Tạm dừng Windows Update** trước lễ để máy không tự khởi động lại.
4. Tắt phần mềm nặng khi đang phát: game, gọi video Zalo/Zoom, nhiều tab trình duyệt. Hẹn giờ diệt virus quét ngoài giờ lễ.
5. Trong OBS chọn bộ nén bằng card hình (**NVENC** hoặc **QuickSync**) nếu máy có. Máy yếu thì phát 1280×720 (xem [OBS-HUONG-DAN.md](OBS-HUONG-DAN.md)).
6. Camera cắm thẳng vào máy, **không cắm qua bộ chia USB**.
7. Thấy **Chất lượng: Yếu** trên trang điều khiển kéo dài vài phút thì báo người kỹ thuật giảm xuống 1280×720.

## Trước lễ 60 phút
- Máy chính đã **cắm dây mạng** (không có dây thì bắt **wifi chính**, sóng mạnh).
- **Tạm dừng Windows Update** trên máy chính (để máy không tự khởi động lại giữa lễ).
- Tắt chế độ ngủ (sleep) của máy chính và của TV/laptop các tầng.
- **Máy chính làm TRƯỚC:** bấm đúp **BẬT HỆ THỐNG LIVE** → đợi cửa sổ điều khiển tự mở ra (không phải gõ địa chỉ web).
- Chờ dòng trạng thái báo **"Chưa phát sóng · OBS đã sẵn sàng"** (lúc đầu có thể hiện "Đang mở OBS…" khoảng 10 giây).
- Bấm **BẮT ĐẦU PHÁT** → thấy "Đang phát sóng".
- **Sau đó mới bật TV các tầng:** mở link xem live (hoặc dấu trang) → kiểm tên thiết bị → bấm **XEM LIVE** (trên TV dùng nút **OK** của remote). Không cần cài gì.
- Kiểm từng TV: có hình, có tiếng. Trên trang điều khiển, mục **Thiết bị xem live** hiện đủ các tầng.

## Trong lễ
- Chuyển camera: bấm nút **Camera 1 / Camera 2 / Màn chờ**.
- Chữ chạy trên TV: bấm 1 câu có sẵn (hoặc gõ câu mới) → **HIỆN CHỮ**. Câu hay dùng: gõ xong bấm **＋ Lưu thành câu có sẵn**; bấm **✕** cạnh câu để xoá.
- Facebook/YouTube: bấm **Phát lên Facebook** / **Phát lên YouTube**. Chưa có stream key thì bấm **Dán stream key** (xem mục "Cài đặt").
- Đưa lời bài hát / slide lên hình (TV + Facebook/YouTube): xem mục "Thiết bị trình chiếu" bên dưới.

## Phòng phát (tab thứ 2 trên trang điều khiển)
- Máy tính: bấm **Phòng phát** ở trên cùng. Điện thoại: tab **Phòng phát** dưới cùng.
- **Cảnh:** mỗi cảnh 1 ô có ảnh nhỏ. **Bấm 1 ô là lên sóng ngay**, ô đang phát có viền đỏ và chữ **LÊN SÓNG**. **Chuyển cảnh**: **Mờ dần** (mềm, nên dùng) hoặc **Cắt ngay**.
- **Âm thanh:** mỗi nguồn tiếng (bàn mixer, điện thoại, nhạc…) có thanh đo mức và thanh kéo âm lượng.
  - Lúc hát to nhất, đỉnh nên ở vùng **vàng**. Chạm **đỏ** thì trang báo "Sắp rè": kéo nhỏ lại.
  - Trang báo "Chưa nghe tiếng" thì kiểm dây và bàn mixer.
  - Nút **Tắt tiếng** đỏ = nguồn đó đang tắt, bấm lại để mở.
- **Điện thoại làm camera** (nút dưới lưới cảnh):
  - Bấm **Thêm điện thoại** → hiện mã QR + link riêng cho điện thoại đó.
  - Trên điện thoại (cùng wifi nhà thờ): mở Camera quét mã QR (hoặc mở link). Lần đầu báo "Kết nối không riêng tư": bấm **Nâng cao → Tiếp tục** (iPhone: **Hiển thị chi tiết → truy cập trang web này**). Cho phép dùng camera.
  - Bấm **BẮT ĐẦU GỬI HÌNH**. Xoay ngang, cắm sạc. Màn hình điện thoại tự giữ sáng.
  - Trên trang điều khiển, lưới cảnh có thêm ô **Điện thoại 1**: bấm là lên sóng. Điện thoại đang lên sóng thì khung hình trên điện thoại có viền đỏ.
  - Không dùng nữa: bấm **Xoá** cạnh điện thoại đó (link cũ hết dùng được, cảnh của nó trong OBS cũng bị xoá).

## Thiết bị trình chiếu (PowerPoint, FreeShow)
Thẻ **Thiết bị trình chiếu** trên trang điều khiển (điện thoại: tab **Chữ**) liệt kê mọi máy đang chiếu slide. Thường có 2 máy: 1 máy chiếu slide chính, 1 máy chiếu lời cho live.

- **Máy dùng FreeShow** (cùng wifi): không cài gì. Trong FreeShow mở tab **Stage**, có sẵn 1 màn hình Stage **không đặt mật khẩu**. Máy live tự tìm mỗi phút; muốn tìm ngay thì bấm **Tìm máy FreeShow**.
- **FreeShow muốn hiện kiểu Cửa sổ nhỏ / Toàn màn hình** (hiện đúng hình slide, không chỉ chữ): cần FreeShow **1.6.4 trở lên** và màn hình Stage phải có mục **Current output**:
  1. Trong FreeShow mở tab **Stage**, chọn màn hình Stage không mật khẩu.
  2. Bấm **+** (thêm mục) → chọn **Current output**. Thấy khung hình slide hiện trong màn hình Stage là đúng.
  3. Để FreeShow mở. Trên trang điều khiển, khung "Trên hình live" hiện slide sau vài giây là đúng.
- **Máy dùng PowerPoint** (cùng wifi):
  - Cài 1 lần: mở link trong mục **Thêm máy trình chiếu** của thẻ (dạng `http://192.168.1.10/gui-loi-bai-hat.cmd`) → tải về → bấm đúp **Gui-loi-bai-hat.cmd**. Windows hỏi "Windows protected your PC" thì bấm **More info → Run anyway**. Lần đầu nhập mã PIN (hỏi anh Daniel).
  - Mỗi buổi: bấm đúp **Gui-loi-bai-hat.cmd**, để cửa sổ đen chạy, rồi chiếu PowerPoint như mọi khi (F5).
- **Chọn máy lên hình:** bấm vào dòng của máy đó trong bảng (dòng có chữ đỏ **LÊN HÌNH**). Mỗi máy nhớ cách hiện riêng, nên đổi máy là đổi luôn cách hiện.
- **Cách hiện** của máy đang lên hình:
  - **Tắt:** trên hình chỉ có camera.
  - **Lời tự động:** máy tự nhận ra slide tựa đề bài hát và slide lời. Tựa đề hiện tên bài + "Trình bày: …", lời hiện 2 dòng ở dải mờ mép dưới. Trang home, slide mục chương trình, câu hỏi giao lưu thì ẩn (chỉ thấy camera).
  - **Cửa sổ nhỏ:** cả slide thu nhỏ ở 1 góc. Chọn **Vị trí** (4 góc) và **Cỡ** (Nhỏ / Vừa / Lớn).
  - **Toàn màn hình:** cả slide phủ kín hình, giống màn chiếu.
  - **Xoá nền xanh lá** (khi hiện Cửa sổ nhỏ / Toàn màn hình): slide làm nền xanh lá thì phần xanh trong suốt, chữ đè lên camera.
- Khung **Trên hình live** cho thấy đúng thứ đang lên TV và Facebook/YouTube. Máy đoán sai (vd hiện slide không phải lời) thì bấm **Ẩn slide này**. Bấm lại là **Hiện lại slide này**.
- Người chiếu chuyển slide nào, TV và Facebook/YouTube đổi theo trong khoảng 1 giây. Hiệu ứng động và video trong slide không lên hình (chỉ hình tĩnh).
- Lần đầu dùng mà thẻ báo "OBS chưa có lớp trình chiếu": bấm **Thêm vào OBS** (1 lần là xong).
- Máy cũ không dùng nữa (dòng xám "Mất liên lạc"): bấm **✕** để gỡ khỏi bảng.

## Cài đặt (menu ☰ → Cài đặt)
Máy nào đang điều khiển cũng mở được. Bấm **LƯU** xong là dùng ngay, tắt máy vẫn còn.
- **YouTube / Facebook:** dán stream key (dán cả địa chỉ `rtmp://…` cũng được, phần mềm tự tách). Key đã lưu chỉ hiện 4 ký tự cuối. Lấy key ở: YouTube Studio → Phát trực tiếp → Khoá sự kiện phát trực tiếp; Facebook → Video trực tiếp → bật "Dùng khoá sự kiện cố định".
- **Màn chờ trên TV:** dòng chữ dưới lời chào, ví dụ "Chương trình sẽ bắt đầu lúc 19:00". TV thấy ngay khi lưu.
- **Mật khẩu OBS:** để trống (phần mềm tự lấy từ OBS). Chỉ nhập khi trang báo "Sai mật khẩu kết nối OBS".
- Máy khác muốn xem: bấm **Sao chép** link xem live → gửi qua Zalo/tin nhắn → máy đó mở link, nhập tên thiết bị, bấm **XEM LIVE**.

## Dùng điện thoại
- **Điều khiển bằng điện thoại:** mở link điều khiển (ví dụ `http://192.168.1.10/dieu-khien`) → nhập mã PIN (hỏi anh Daniel). **Điện thoại và máy chính điều khiển cùng lúc được**, không ai phải thoát; bấm nút ở máy này thì máy kia thấy ngay. Có 4 tab ở dưới cùng:
  - **Phát sóng:** trạng thái, hình live, nút đổi camera, nút **BẮT ĐẦU PHÁT / DỪNG PHÁT**.
  - **Chữ** (thiết bị trình chiếu + chữ chạy), **FB/YT**, **Thiết bị** (link xem live + máy đang xem). Tab **Phát sóng** có chấm đỏ khi đang phát.
- Menu ☰ liệt kê các máy đang điều khiển. Trên máy chính, bấm vào một máy → **Cho thoát** để đẩy máy lạ ra.
- **Đi các tầng kiểm tra:** mở link xem live → nhập tên (ví dụ "Điện thoại anh Tâm") → **XEM LIVE**. Điện thoại mặc định **tắt tiếng**. Nhìn mục **Kiểm tra nhanh**:
  - **Hình:** Tốt hay giật.
  - **Tiếng:** vạch xanh nhảy là có tiếng. Không cần bật loa giữa lễ.
  - **Mạng:** Tốt hay yếu.
  - Xoay ngang điện thoại thì hình phóng to như TV.

## Sau lễ
- **DỪNG PHÁT** (bấm xác nhận) → **Tắt hệ thống live**.

## Nếu… thì…
| Nếu | Thì |
|---|---|
| TV đứng hình | Bấm **Kết nối lại** (ở mục Thiết bị xem live) → vẫn đứng thì bấm F5 trên TV đó → vẫn không được thì mở link dự phòng → cuối cùng dùng laptop + dây HDMI |
| Trang báo "OBS chưa mở" | Bấm **Mở OBS**, chờ khoảng 10 giây |
| Trang báo "Đang mở OBS…" quá 1 phút | Tắt OBS (nếu đang mở) rồi bấm **Mở OBS** lại. Vẫn vậy thì gọi người kỹ thuật |
| Trang báo "Không kết nối được OBS" | Bấm **Thử kết nối lại**. Vẫn lỗi thì gọi người kỹ thuật (thường do sai mật khẩu kết nối trong OBS) |
| Trang báo "Máy chủ chưa nhận được hình" | Bấm **DỪNG PHÁT** rồi **BẮT ĐẦU PHÁT** lại. Vẫn lỗi thì gọi người kỹ thuật kiểm tra mục Stream trong OBS |
| Bấm BẮT ĐẦU PHÁT, trang báo "OBS không phát được" | Gọi người kỹ thuật: trong OBS, mục Settings (Cài đặt) → Stream (Luồng) phải chọn **WHIP** |
| TV hiện nút **Bấm để xem** | Bấm **OK** trên remote (TV đời cũ chặn tự phát có tiếng) |
| Thẻ Facebook/YouTube báo "Mất kết nối, đang thử lại…" | Không cần làm gì: phần mềm tự thử lại mỗi 3 giây. Kéo dài quá 1 phút thì xem dòng **Internet** và gọi người kỹ thuật |
| Trang báo "Máy chủ hình chưa chạy" | Mở menu ☰ → **Tắt hệ thống live** → bấm đúp **BẬT HỆ THỐNG LIVE** lại |
| TV báo không vào được trang | Kiểm máy chính đã bấm **BẬT HỆ THỐNG LIVE** chưa, rồi bấm F5 trên TV |
| Trang báo "Internet: Mất" | TV trong nhà thờ vẫn xem bình thường; chỉ Facebook/YouTube bị ảnh hưởng. Gọi người kỹ thuật bật 4G dự phòng |
| Điện thoại báo "Máy chính đã cho máy này thoát" | Máy chính vừa cho điện thoại thoát. Cần điều khiển tiếp thì bấm **Vào lại** |
| Điện thoại camera báo không mở được trang | Kiểm điện thoại cùng wifi nhà thờ; link phải bắt đầu bằng `https://` và có `:8443`; máy chính đã chạy **open-firewall** sau lần cập nhật này (hỏi anh Daniel) |
| Máy PowerPoint ghi "Mất liên lạc" | Trên laptop đó bấm đúp **Gui-loi-bai-hat.cmd** (cửa sổ đen phải đang mở); kiểm laptop bắt wifi chính |
| Không thấy máy FreeShow trong bảng | Kiểm laptop bắt cùng wifi, FreeShow đang mở, tab **Stage** có màn hình Stage; Windows trên laptop hỏi tường lửa cho FreeShow thì bấm **Allow**; rồi bấm **Tìm máy FreeShow** |
| Máy FreeShow ghi "Cần mở khoá" | Trong FreeShow mở tab **Stage**, bỏ mật khẩu của màn hình Stage (hoặc tạo 1 màn hình mới không mật khẩu) |
| Thẻ Thiết bị trình chiếu báo "Chưa nhận được ảnh slide" (FreeShow) | Làm 3 bước "Current output" ở mục Thiết bị trình chiếu. Bản FreeShow cũ hơn 1.6.4 thì cập nhật FreeShow. Tạm thời chọn **Lời tự động** (chỉ cần chữ, chạy ngay) |
| Ô cảnh điện thoại ghi "Ngừng kết nối" / "Mạng yếu" | Điện thoại đó: mở lại trang camera, bấm **BẮT ĐẦU GỬI HÌNH**; mạng yếu thì đứng gần cục wifi hơn |
| Bấm **Chỉ lời** mà không thấy lời | Slide đang chiếu là trang home hoặc không có chữ (thẻ ghi rõ). Muốn chiếu nguyên slide thì bấm **Cả slide** |
| Điện thoại không mở được link | Kiểm điện thoại đang bắt **wifi chính** của nhà thờ (không phải 4G, không phải wifi khách) |

Các tình huống khác sẽ bổ sung sau buổi chạy thử ngày 20/12.
