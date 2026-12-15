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
- **Tools → WebSocket Server Settings:** bật, cổng **4455**, mật khẩu = giá trị `OBS_WS_PASSWORD` trong `.env`. Trình cài đặt thường đã làm sẵn bước này.

## 2. Nguồn hình và tiếng (Sources)
- Mỗi camera USB/capture card: thêm **Video Capture Device**.
- Mixer qua soundcard: thêm **Audio Input Capture** (chọn đúng soundcard).
- Chỉnh mức tiếng: đỉnh khoảng **−10 dB**, không chạm vạch đỏ.
- Tiếng lệch hình: **Advanced Audio Properties → Sync Offset**.

## 3. Cảnh (Scenes)
- Tạo cảnh: **Màn chờ**, **Camera 1**, **Camera 2** (thêm nếu có nhiều camera).
- Tên cảnh là chữ hiện trên nút của trang điều khiển, nên đặt tên dễ hiểu.
- **Cảnh phụ** (vd nhóm lời bài hát) đặt tên **bắt đầu bằng `_`** (vd `_Lời bài hát`) để trang điều khiển không hiện thành nút.

## 4. Lời bài hát
- Mỗi đoạn lời là một **Text (GDI+)** đặt ở **mép dưới** màn hình (chữ chạy thông báo nằm ở mép trên nên không đè nhau).
- Bật/tắt bằng biểu tượng **con mắt**, hoặc gán **hotkey**.
- Lời bài hát hiện ở mọi nơi: TV nội bộ và Facebook/YouTube.

## 5. Thử phát
- Trên trang điều khiển bấm **BẮT ĐẦU PHÁT** (hoặc trong OBS bấm Start Streaming) → mở `http://<IP máy chính>:8889/live` trên laptop khác để kiểm tra.
