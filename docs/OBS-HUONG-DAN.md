# Hướng dẫn OBS (cho người kỹ thuật)

> **Bản khung.** Nội dung đầy đủ, từng bước, kèm ảnh chụp màn hình sẽ viết ở **T10**. Trong đêm lễ người vận hành **không cần mở OBS**: mọi thao tác nằm trên trang điều khiển. Tài liệu này chỉ để **dựng cảnh 1 lần**.

## 1. Cài đặt phát (Settings)
- **Stream:** Service = **WHIP**, Server = `http://127.0.0.1:8889/live/whip`, Bearer Token để trống.
- **Output** (chế độ Advanced, tab Streaming):
  - Encoder: NVENC/QuickSync nếu máy có card hỗ trợ, không thì x264.
  - Rate control CBR, Bitrate **3500 kbps**, Keyframe interval **2 s**.
  - Profile **baseline**, **B-frames = 0**, Tune **zerolatency** (x264).
- **Video:** Base/Output 1920×1080 (máy yếu thì 1280×720), **30 fps**.
- **Audio:** Sample rate **48 kHz**.
- **Tools → WebSocket Server Settings:** bật, cổng **4455**, có mật khẩu. Trình cài đặt làm sẵn bước này; server tự đọc mật khẩu trong cấu hình OBS nên không phải chép đi đâu (nhập tay chỉ khi cần: trang điều khiển → menu ☰ → Cài đặt → Mật khẩu OBS).

## 2. Nguồn hình và tiếng (Sources)
- Mỗi camera USB/capture card: thêm **Video Capture Device**.
- Mixer qua soundcard: thêm **Audio Input Capture** (chọn đúng soundcard).
- Chỉnh mức tiếng: đỉnh khoảng **−10 dB**, không chạm vạch đỏ.
- Tiếng lệch hình: **Advanced Audio Properties → Sync Offset**.

## 3. Cảnh (Scenes)
- Tạo cảnh: **Màn chờ**, **Camera 1**, **Camera 2** (thêm nếu có nhiều camera).
- Tên cảnh là chữ hiện trên nút của trang điều khiển, nên đặt tên dễ hiểu.
- **Cảnh phụ** (cảnh lồng vào cảnh khác) đặt tên **bắt đầu bằng `_`** để trang điều khiển không hiện thành nút. Thứ tự nút trên trang giống thứ tự cảnh trong OBS (trên → dưới).

## 4. Lời bài hát / trình chiếu PowerPoint
- Không cần gõ lời vào OBS nữa (Daniel chốt 16/12): lời và slide lấy thẳng từ PowerPoint trên laptop trình chiếu, người vận hành chọn **Tắt / Chỉ lời / Slide góc / Cả slide** trên trang điều khiển. Cách dùng: [HUONG-DAN-SU-DUNG.md](HUONG-DAN-SU-DUNG.md) mục "Trình chiếu PowerPoint".
- OBS chỉ cần **1 nguồn Browser Source** tên **`Lời bài hát (tự động)`** nằm trên cùng trong mọi cảnh, mở trang `http://127.0.0.1/loi-bai-hat` (nền trong suốt) cỡ bằng khung hình (1920×1080). Trang điều khiển có nút **Thêm vào OBS** làm việc này tự động; server tự sửa lại địa chỉ khi đổi cổng.
- Thêm cảnh mới sau này: bấm lại **Thêm vào OBS** (cảnh nào có rồi thì bỏ qua), hoặc trong OBS: Sources (Nguồn) → **+** → Add Existing (Thêm nguồn đã có) → `Lời bài hát (tự động)`.
- Giữ nguồn này **trên cùng** danh sách Sources để lời không bị camera che. Không bật "Refresh browser when scene becomes active".
- Lời nằm trong hình nên hiện ở mọi nơi: TV nội bộ và Facebook/YouTube. Chữ chạy thông báo nằm ở mép trên và chỉ có trên TV, nên không đè lời.

## 5. Thử phát
- Trên trang điều khiển bấm **BẮT ĐẦU PHÁT** (hoặc trong OBS bấm Start Streaming) → mở `http://<IP máy chính>:8889/live` trên laptop khác để kiểm tra.
