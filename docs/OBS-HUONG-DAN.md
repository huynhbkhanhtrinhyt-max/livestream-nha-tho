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

## 4. Lời bài hát / thiết bị trình chiếu (PowerPoint, FreeShow)
- Không cần gõ lời vào OBS (Daniel chốt 16/12, mở rộng 18/12): lời và slide lấy thẳng từ máy trình chiếu (PowerPoint hoặc FreeShow). Người vận hành chọn máy nào lên hình và cách hiện (**Tắt / Lời tự động / Cửa sổ nhỏ / Toàn màn hình**) trên trang điều khiển. Cách dùng: [HUONG-DAN-SU-DUNG.md](HUONG-DAN-SU-DUNG.md) mục "Thiết bị trình chiếu".
- OBS chỉ cần **1 nguồn Browser Source** tên **`Lời bài hát (tự động)`** nằm trên cùng trong mọi cảnh, mở trang `http://127.0.0.1/loi-bai-hat` (nền trong suốt) cỡ bằng khung hình (1920×1080). Trang điều khiển có nút **Thêm vào OBS** làm việc này tự động; server tự sửa lại địa chỉ khi đổi cổng.
- Thêm cảnh mới sau này: bấm lại **Thêm vào OBS** (cảnh nào có rồi thì bỏ qua), hoặc trong OBS: Sources (Nguồn) → **+** → Add Existing (Thêm nguồn đã có) → `Lời bài hát (tự động)`.
- Giữ nguồn này **trên cùng** danh sách Sources để lời không bị camera che. Không bật "Refresh browser when scene becomes active".
- Lời nằm trong hình nên hiện ở mọi nơi: TV nội bộ và Facebook/YouTube. Chữ chạy thông báo nằm ở mép trên và chỉ có trên TV, nên không đè lời.

## 5. Thử phát
- Trên trang điều khiển bấm **BẮT ĐẦU PHÁT** (hoặc trong OBS bấm Start Streaming) → mở `http://<IP máy chính>:8889/live` trên laptop khác để kiểm tra.

## 6. Chỉnh OBS cho hình nhanh (trễ thấp)
Làm 1 lần trên máy chính, khoảng 15 phút. Đang phát thì làm xong phải **DỪNG PHÁT** rồi **BẮT ĐẦU PHÁT** lại.

1. Mở OBS, bấm **Settings** (góc dưới bên phải).
   Thấy: cửa sổ Settings, cột trái có General, Stream, Output, Audio, Video…
2. Cột trái bấm **Output**. Ô **Output Mode** (trên cùng) chọn **Advanced**.
   Thấy: các tab Streaming, Recording, Audio, Replay Buffer.
3. Tab **Streaming**, ô **Video Encoder**:
   - Có **NVIDIA NVENC H.264** thì chọn nó, làm bước 4.
   - Không có thì chọn **x264**, làm bước 5.
4. Với **NVIDIA NVENC H.264**, đặt:
   - **Rate Control**: CBR · **Bitrate**: 3500 Kbps · **Keyframe Interval**: 2 s
   - **Preset**: P4: Medium · **Tuning**: Ultra Low Latency · **Multipass Mode**: Disabled
   - **Profile**: baseline · bỏ tick **Look-ahead** · bỏ tick **Psycho Visual Tuning** · **Max B-frames**: 0

   Thấy: đủ các ô như trên, không ô nào báo đỏ.
5. Với **x264**, đặt:
   - **Rate Control**: CBR · **Bitrate**: 3500 Kbps · **Keyframe Interval**: 2 s
   - **CPU Usage Preset**: veryfast · **Profile**: baseline · **Tune**: zerolatency · **x264 Options**: để trống

   Thấy: ô Tune ghi zerolatency.
6. Bấm **Apply**.
7. Cột trái bấm **Video**:
   - **Base (Canvas) Resolution**: 1920x1080
   - **Output (Scaled) Resolution**: 1280x720 (máy mạnh thì 1920x1080)
   - **Common FPS Values**: 30

   Bấm **Apply**.
8. Cột trái bấm **Advanced**, mục **Stream Delay**: bỏ tick **Enable**. Bấm **OK** để đóng Settings.
9. Khung **Sources**: chuột phải từng camera (**Video Capture Device**) → **Properties** → kéo xuống ô **Buffering**, chọn **Disable** → **OK**.
   Thấy: hình camera vẫn hiện bình thường.
10. Đo độ trễ:
    - Trên điện thoại mở đồng hồ bấm giờ (Stopwatch), bấm chạy, đưa trước camera.
    - Đặt 1 TV (hoặc laptop) đang xem live ngay cạnh, chụp 1 tấm ảnh có cả điện thoại và TV.
    - Độ trễ = số trên điện thoại − số trên TV.

    Thấy: dưới 0,5 giây là tốt. Trên 1 giây thì chụp ảnh gửi anh Daniel.
