# Hướng dẫn sử dụng (cho người vận hành)

> **Bản khung.** Bản đầy đủ, kèm ảnh chụp màn hình, sẽ viết ở **T10**. Mã PIN: hỏi anh Daniel.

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
| Mạng | Có cổng mạng dây (LAN) | Cổng mạng dây 1 Gbps |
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
- Máy chính đã **cắm dây mạng**.
- **Tạm dừng Windows Update** trên máy chính (để máy không tự khởi động lại giữa lễ).
- Tắt chế độ ngủ (sleep) của máy chính và của TV/laptop các tầng.
- **Máy chính làm TRƯỚC:** bấm đúp **BẬT HỆ THỐNG LIVE** → đợi cửa sổ điều khiển tự mở ra (không phải gõ địa chỉ web).
- Chờ dòng trạng thái báo **"Chưa phát sóng · OBS đã sẵn sàng"** (lúc đầu có thể hiện "Đang mở OBS…" khoảng 10 giây).
- Bấm **BẮT ĐẦU PHÁT** → thấy "Đang phát sóng".
- **Sau đó mới bật TV các tầng:** mở link xem live (hoặc dấu trang) → kiểm tên thiết bị → bấm **XEM LIVE** (trên TV dùng nút **OK** của remote). Không cần cài gì.
- Kiểm từng TV: có hình, có tiếng. Trên trang điều khiển, mục **Thiết bị xem live** hiện đủ các tầng.

## Trong lễ
- Chuyển camera: bấm nút **Camera 1 / Camera 2 / Màn chờ**.
- Chữ chạy trên TV: gõ nội dung hoặc chọn câu có sẵn → **HIỆN CHỮ**.
- Facebook/YouTube: bấm **Phát lên Facebook** / **Phát lên YouTube**.
- Máy khác muốn xem: bấm **Sao chép** link xem live → gửi qua Zalo/tin nhắn → máy đó mở link, nhập tên thiết bị, bấm **XEM LIVE**.

## Dùng điện thoại
- **Điều khiển bằng điện thoại:** mở link điều khiển (ví dụ `http://192.168.1.10/dieu-khien`) → nhập mã PIN (hỏi anh Daniel). Mỗi lúc chỉ 1 máy được điều khiển. Có 4 tab ở dưới cùng:
  - **Phát sóng:** trạng thái, hình live, nút đổi camera, nút **BẮT ĐẦU PHÁT / DỪNG PHÁT**.
  - **Chữ chạy**, **FB/YT**, **Thiết bị** (link xem live + máy đang xem). Tab **Phát sóng** có chấm đỏ khi đang phát.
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
| Điện thoại không vào được trang điều khiển | Đang có máy khác giữ quyền điều khiển. Hỏi người đang giữ, hoặc giành quyền trên máy chính |
| Điện thoại không mở được link | Kiểm điện thoại đang bắt **wifi chính** của nhà thờ (không phải 4G, không phải wifi khách) |

Các tình huống khác sẽ bổ sung sau buổi chạy thử ngày 20/12.
