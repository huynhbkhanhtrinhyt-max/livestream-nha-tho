# Buổi live sáng Giáng sinh 25/12/2026

Viết từ nhật ký máy chính. Bản gốc nằm ở `data/theo-doi/nhat-ky/` trên máy nhận nhật ký, không đưa lên git.
Cột **Chắc tới đâu**: *Chắc* = nhật ký ghi rõ · *Có thể* = suy từ nhật ký, chưa kiểm tại chỗ · *Chưa rõ* = thiếu dữ liệu.
Lỗi đêm trước và các mã C1–C9: [NHAT-KY-LOI-2026-12-24.md](NHAT-KY-LOI-2026-12-24.md).

## Kết quả chung

- **Phát từ 8:15 tới ít nhất 10:22 (127 phút), không ghi nhận lần nào mất hình.** CPU 1–3%, không lần nào báo giật.
- TV LG xem từ 8:17 tới hết phần có nhật ký, không rớt lần nào.
- **28 phút đầu gần như không có tiếng**, tốt từ 8:44.
- Máy chính đã chạy bản mới (T37): lớp HDMI lệch khung được tự sửa lúc 8:13.
- Có dùng: trình chiếu PowerPoint qua mạng nội bộ (kiểu Cửa sổ nhỏ), link xem từ xa. Không dùng: Facebook/YouTube.

## Diễn biến

| Giờ | Việc |
|---|---|
| 8:12 | Mở phần mềm. 8:13 khởi động lại một lần |
| 8:14 | Chọn camera (`Video Capture Device`) |
| 8:15 | Bắt đầu phát |
| 8:17 | TV LG vào xem |
| 8:26 | TV thứ hai vào xem (có thể là TV TCL) |
| 8:36 | Laptop trình chiếu nối được. Mất liên lạc 8:38, nối lại 8:40, sau đó ổn tới hết |
| 8:40 | Thử nhận slide qua dây HDMI, bị lỗi, quay lại mạng nội bộ ngay |
| 8:44 | Tiếng tốt |
| 8:45–9:15 | Đổi qua lại giữa 2 camera nhiều lần, không lỗi |
| 9:30 | TV thứ hai mất kết nối, không vào lại |
| 9:36 | Bật link xem từ xa, có 2 điện thoại vào xem |
| 9:40 | Thêm điện thoại làm camera, mạng yếu, xoá sau chưa đầy 1 phút. Chưa lên sóng |
| 10:21 | Tắt link xem từ xa |
| 10:22 | Dòng nhật ký cuối. Lúc đó vẫn đang phát tốt |

## A. Lỗi gặp trong buổi

| # | Giờ | Chuyện gì | Nguyên nhân | Chắc tới đâu | Cách xử lý |
|---|---|---|---|---|---|
| A1 | 8:15–8:44 | Phát mà tiếng rất nhỏ hoặc im: đỉnh -45 tới -70 dB (lúc tốt là -13 tới -25 dB) | Không có âm thanh đủ to đi vào từ mixer. Tối 24/12 cũng bị | Tiếng nhỏ: chắc. Do mixer chưa mở hoặc dây: có thể | Thử tiếng trước giờ lễ, xem cột tiếng nhảy rồi mới phát. Sửa phần mềm: C8 |
| A2 | trước 8:36 | Laptop trình chiếu không mở được link tải và link xem live | Có thể gõ thiếu dấu gạch: Daniel nhắn link là `/livepowerpoint.cmd`, đúng là `/live-powerpoint.cmd`. Trang xem live cũng không mở được nên có thể còn sai địa chỉ máy hoặc khác wifi | Chưa rõ | Bấm nút Sao chép ở mục trình chiếu rồi gửi link, không gõ tay. Sửa phần mềm: D3 |
| A3 | 8:38–8:40 | Laptop trình chiếu mất liên lạc 2 phút rưỡi | Wifi, hoặc cửa sổ Live-PowerPoint bị đóng rồi mở lại | Chưa rõ | Cắm dây mạng cho laptop |
| A4 | 8:40 | Chọn Dây HDMI thì báo lỗi | Cài đặt đang nhớ nguồn `Video Capture Device 2`, nguồn này không còn trong OBS | Chắc | Chọn lại ở ô "Hình HDMI trong OBS". Sửa phần mềm: D1 |
| A5 | 8:12–8:14 | Mở phần mềm xong khung hình trống tới khi có người chọn camera | Tối trước điện thoại lên sóng sau cùng. Phần mềm gỡ điện thoại khi mở buổi mới nên không còn nguồn nào hiện | Có thể | Mở lên thì chọn camera trước khi phát. Sửa phần mềm: D2 |
| A6 | 9:30 | TV thứ hai mất kết nối sau 64 phút, không vào lại | Có người tắt TV, hoặc trình duyệt TV tự thoát | Chưa rõ | Hỏi người ở tầng đó |
| A7 | 9:40 | Điện thoại quay phim yếu mạng 10 giây | Wifi không đủ | Có thể | Đứng gần cục phát wifi, giữ 720p |
| A8 | từ 8:13 tới hết | Báo "Camera USB lỗi hình" khoảng 3.600 lần/phút | Đều 60 lần/giây như đêm 24/12, không ai báo hình hỏng | Có thể là báo động giả | Sửa phần mềm: C4 |
| A9 | 10:00–10:22 | Tiếng nhỏ dần, phần lớn đỉnh -30 tới -50 dB | Người nói nhỏ, hoặc lễ đã vãn | Chưa rõ | Hỏi người ngồi xem |

Nhật ký dừng ở 10:22 mà không có dòng báo tắt, giống tối 24/12. Chương trình đã kết thúc nên nhiều khả năng là tắt máy bình thường.

## B. So với đêm 24/12

- **TV thứ hai tốt hơn hẳn:** xem bản nét đầy đủ gần như suốt 64 phút, chỉ yếu mạng lúc mới vào. Tối trước TV TCL yếu mạng 45 phút (chưa chắc là cùng một TV). Tên vẫn hiện sai là "Điện thoại Android".
- **Chưa hết:** tiếng im lúc mới phát (hai buổi liền), wifi yếu cho điện thoại quay phim, báo động giả camera USB.

## C. Đề nghị sửa phần mềm (chờ Daniel duyệt)

| # | Việc | Vì sao | Ưu tiên |
|---|---|---|---|
| C8 | Báo trước khi phát nếu nguồn tiếng đang im (đã đề nghị 24/12) | A1, hai buổi liền | **Cao** (trước là Vừa) |
| D1 | Dây HDMI trỏ vào nguồn không còn: hiện đúng câu "Chọn lại ở ô Hình HDMI trong OBS". Hiện chỉ báo chung chung vì `hdmiService.syncObs` gọi `layers.apply` trước khi kiểm nguồn | A4 | Vừa |
| D2 | Mở buổi mới mà cảnh không còn nguồn nào hiện: nhắc chọn camera trước khi phát | A5 | Vừa |
| D3 | Cho link tải chạy cả khi gõ thiếu dấu gạch (`/livepowerpoint.cmd`) | A2 | Thấp |
| C4, C6 | Bỏ báo động giả camera; giữ nhật ký các lần chạy trước | A8; không biết vì sao khởi động lại lúc 8:13 | Vừa |

## D. Chuẩn bị cho lần sau

1. Mở máy và **thử tiếng trước khi bấm phát**, đứng cạnh TV nghe thử.
2. Chọn camera, nhìn khung Xem live có hình rồi mới phát.
3. Gửi link trình chiếu bằng nút Sao chép.
4. Kéo dây mạng cho laptop trình chiếu và các TV.

## E. Điều nhật ký không cho biết

- Chữ trình chiếu có lên TV đúng không, hình có sọc hay lệch tiếng không.
- Giờ lễ bắt đầu và kết thúc, nên không biết 28 phút thiếu tiếng có rơi vào giờ lễ không.
- TV thứ hai là TV nào, và ai tắt nó lúc 9:30.
