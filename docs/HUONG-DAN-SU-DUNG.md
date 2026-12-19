# Hướng dẫn sử dụng Live Nhà Thờ (người vận hành)

Mọi thao tác nằm trên **1 cửa sổ "Live Nhà Thờ"** của máy chính. Không cần mở OBS. Mã PIN: hỏi anh Daniel.
Cài đặt lần đầu: [HUONG-DAN-CAI-DAT.md](HUONG-DAN-CAI-DAT.md). Bản PDF có ảnh: [pdf/Huong-dan-Su-dung.pdf](pdf/Huong-dan-Su-dung.pdf).

## 1. Trước lễ 60 phút (máy chính)
1. Cắm sạc, cắm dây mạng, cắm camera và soundcard (cắm thẳng vào máy, không qua bộ chia USB).
2. **Tạm dừng Windows Update**, tắt chế độ ngủ (Cài đặt → Hệ thống → Nguồn → **Không bao giờ**).
3. Bấm đúp **BẬT HỆ THỐNG LIVE** trên Desktop (mất biểu tượng: mở thư mục `C:\LiveStream`, bấm đúp biểu tượng cùng tên trong đó).
   - Máy tự đóng OBS và các phần mềm cũ còn chạy rồi mở lại cho sạch. Nếu một phần mềm hỏi lưu thì chọn **Lưu**.
   - ✓ Cửa sổ "Live Nhà Thờ" tự mở. Chờ dòng **"Chưa phát sóng · OBS đã sẵn sàng"** (khoảng 10 giây).
4. Bấm **BẮT ĐẦU PHÁT** → ✓ **ĐANG PHÁT SÓNG** kèm đồng hồ.

## 2. Bật TV các tầng (sau khi máy chính đã phát)
1. Mở trình duyệt trên TV/laptop → vào **link xem live** (lấy bằng nút **Sao chép** trên trang điều khiển, vd `http://192.168.1.10`).
2. Nhập tên (vd "TV Tầng 2") → **XEM LIVE** (TV: nút **OK** của remote). Lần sau chỉ cần bấm **XEM LIVE**.
3. ✓ Trên trang điều khiển, thẻ **Thiết bị xem live** hiện đủ các tầng.
4. Smart TV: lưu **dấu trang**. Laptop cắm TV bằng HDMI: tắt chế độ ngủ.

## 3. Trong lễ
1. **Đổi camera:** bấm **Màn chờ / Camera 1 / Camera 2** dưới khung hình. (Tab **Phòng phát**: bấm 1 ô cảnh là lên sóng ngay; ô đang phát viền đỏ.)
2. **Chữ chạy trên TV:** chọn câu có sẵn hoặc gõ câu mới → **HIỆN CHỮ**.
   - **Màn chờ trên TV** (thẻ ngay dưới): sửa câu dưới lời chào, vd "Chương trình sẽ bắt đầu lúc 19:00" → **LƯU**. ✓ TV đang ở màn chờ đổi chữ ngay.
3. **Lời bài hát / slide:** thẻ **Thiết bị trình chiếu** → bấm dòng của laptop đang chiếu (✓ chữ đỏ **LÊN HÌNH**) → chọn cách hiện:
   - **Lời tự động:** tên bài + lời ở dải mờ mép dưới (nên dùng).
   - **Cửa sổ nhỏ** (chọn góc, cỡ) · **Toàn màn hình** · **Tắt**.
   - Hiện sai slide: bấm **Ẩn slide này**.
4. **Facebook/YouTube:** bấm **Phát lên Facebook** / **Phát lên YouTube**.
5. **Âm thanh** (tab **Phòng phát**): hát to nhất thì đỉnh ở vùng **vàng**. Trang báo "Sắp rè" thì kéo nhỏ lại.

## 4. Sau lễ
1. **DỪNG PHÁT** → bấm xác nhận.
2. Menu ☰ → **Tắt hệ thống live** → xác nhận.

## 5. Cài đặt (menu ☰ → Cài đặt)
- **YouTube / Facebook:** dán stream key → **LƯU**. Lấy key: YouTube Studio → Phát trực tiếp → Khoá sự kiện; Facebook → Video trực tiếp → bật "Dùng khoá sự kiện cố định".
- **Mật khẩu OBS:** để trống. Chỉ nhập khi trang báo "Sai mật khẩu kết nối OBS".
- **Cập nhật phần mềm** (chỉ máy chính, khi không phát): thấy chấm đỏ **Có bản mới** → **CẬP NHẬT HỆ THỐNG LIVE** → **Cập nhật ngay** → chờ 2–5 phút, trang tự mở lại và báo **Đã cập nhật xong**.

## 6. Dùng điện thoại
- Điện thoại bắt **wifi chính** của nhà thờ (không dùng 4G, wifi khách).
- **Điều khiển:** mở `http://<IP máy chính>/dieu-khien` → nhập PIN. Máy chính và điện thoại điều khiển cùng lúc được.
- **Đi kiểm tra các tầng:** mở link xem live → **XEM LIVE** → xem mục **Kiểm tra nhanh** (Hình · Tiếng · Mạng).
- **Làm camera:** tab **Phòng phát** → **Điện thoại làm camera** → **Thêm điện thoại** → quét mã QR bằng điện thoại → báo "Kết nối không riêng tư" thì **Nâng cao → Tiếp tục** → **BẮT ĐẦU GỬI HÌNH**. Xoay ngang, cắm sạc.

## 7. Nếu… thì…
| Nếu | Thì |
|---|---|
| TV đứng hình | **Kết nối lại** (thẻ Thiết bị xem live) → F5 trên TV → link dự phòng `http://<IP máy chính>:8889/live` → laptop + dây HDMI |
| Trang báo "OBS chưa mở" | Bấm **Mở OBS**, chờ 10 giây |
| "Không kết nối được OBS" / "Đang mở OBS…" quá 1 phút | Bấm đúp lại **BẬT HỆ THỐNG LIVE** (máy tự đóng OBS rồi mở lại) |
| "Máy chủ chưa nhận được hình" | **DỪNG PHÁT** → **BẮT ĐẦU PHÁT**. Vẫn lỗi: gọi người kỹ thuật kiểm OBS → Settings → Stream phải là **WHIP** |
| "Máy chủ hình chưa chạy" | Bấm đúp lại **BẬT HỆ THỐNG LIVE** |
| BẬT HỆ THỐNG LIVE hỏi "ĐANG PHÁT SÓNG" | Đang phát mà lỡ bấm: chỉ bấm Enter (huỷ). Gõ Y chỉ khi hệ thống bị treo |
| TV báo không vào được trang | Máy chính đã bấm **BẬT HỆ THỐNG LIVE** chưa → F5 trên TV |
| TV hiện nút **Bấm để xem** | Bấm **OK** trên remote |
| Facebook/YouTube "Mất kết nối, đang thử lại…" | Không cần làm gì (tự thử lại). Quá 1 phút: xem dòng **Internet**, gọi người kỹ thuật |
| "Internet: Mất" | TV trong nhà thờ vẫn xem được. Gọi người kỹ thuật bật 4G dự phòng |
| Laptop PowerPoint "Mất liên lạc" | Trên laptop bấm đúp **Gui-loi-bai-hat.cmd** (để cửa sổ đen mở) |
| Không thấy máy FreeShow | Laptop cùng wifi, FreeShow đang mở, tab **Stage** có layout không mật khẩu → **Tìm máy FreeShow** |
| "Chưa nhận được ảnh slide" (FreeShow) | Tạm chọn **Lời tự động**. Báo người kỹ thuật làm Bước 4 của hướng dẫn cài đặt |
| Máy chiếu HDMI đen khi dùng FreeShow | FreeShow → Settings → Other → bật **Disable hardware acceleration** → tắt hẳn FreeShow (nút X) rồi mở lại |
| Cập nhật quá 15 phút chưa xong | Xem cửa sổ "Cập nhật Live Nhà Thờ" trên máy chính: chữ đỏ thì chụp màn hình gửi anh Daniel |
| Điện thoại không mở được link | Kiểm điện thoại bắt **wifi chính** |
