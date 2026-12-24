# Lỗi gặp trong đêm Giáng sinh 24/12/2026

Viết từ nhật ký 3 máy đã chạy phần mềm trong ngày. Bản gốc nằm ở `data/theo-doi/nhat-ky/` trên máy nhận nhật ký, không đưa lên git.
Cột **Chắc tới đâu**: *Chắc* = nhật ký ghi rõ · *Có thể* = suy từ nhật ký, chưa kiểm tại chỗ · *Chưa rõ* = thiếu dữ liệu.

## Kết quả chung

- **Máy chính phát liên tục 18:16–21:08 (172 phút), không mất hình lần nào.** CPU thường 2–5%, không lần nào báo giật.
- Tiếng tốt từ 18:36. TV LG xem gần hết buổi. Điện thoại quay phim ổn định từ 18:49.
- Chỗ yếu nhất: **mạng tới TV** và **đường tiếng lúc mới mở máy**.
- Chưa thử được: Facebook/YouTube (không bật lần nào), 5 người xem từ xa cùng lúc.

## A. Lỗi trên máy chính

| # | Giờ | Chuyện gì | Nguyên nhân | Chắc tới đâu | Cách xử lý |
|---|---|---|---|---|---|
| A1 | 18:27–19:22 | TV TCL đứng hình, mạng yếu suốt 45 phút (từ 18:37), rời 19:22, không vào lại | Wifi tới TV yếu. Phần mềm nhận nhầm TV là điện thoại nên hiện tên "Điện thoại Android" và cho bản 480p | Mạng yếu: chắc. Máy đó là TV TCL: có thể | Kéo dây mạng. Sửa phần mềm: C1, C2 |
| A2 | 18:18–18:24 | Phát 6 phút không có tiếng (khoảng -75 dB) | Không có âm thanh đi vào đầu UGREEN. Chiều cũng vậy, 14:57 đầu UGREEN mất kết nối rồi nối lại thì có tiếng | Có thể: mixer chưa mở, hoặc đầu UGREEN cần cắm lại | Thử tiếng trước giờ lễ 1 tiếng. Im thì rút, chờ 5 giây, cắm lại |
| A3 | 18:56–18:58 | Máy FreeShow rớt kết nối 4 lần trong 2 phút, sau đó ổn | Máy vừa vào wifi, lúc đó wifi đang có thêm điện thoại quay phim | Có thể | Cắm dây mạng cho máy FreeShow |
| A4 | 20:27–20:29 | TV LG mất hình gần 2 phút, sau hơn 2 tiếng chạy tốt | Wifi chập chờn hoặc trình duyệt TV tự thoát | Chưa rõ | Dây mạng cho TV LG. Lặp lại thì xem mục C5 |
| A5 | 15:05–15:07 | TV LG lần đầu mất khoảng 70 giây mới có hình | Cách phát dành cho TV đời cũ phải thử lại vài lần | Chắc là chậm, chưa rõ vì sao | Mở TV sớm. Sửa phần mềm: C5 |
| A6 | 18:48 | Điện thoại quay phim yếu mạng 15 giây lúc gửi 1080p | Wifi không đủ | Chắc | Giữ 720p (đã làm, sau đó không yếu lại) |
| A7 | 14:55, 14:57, 15:30–15:31 | Thêm thiết bị thu hình thứ hai, thứ ba thì không mở được: `Run failed 0x800705AA` | Nhiều thiết bị chung một đường USB nên thiếu băng thông | Có thể | Cắm mỗi thiết bị vào một cổng USB khác nhau, không qua hub |
| A8 | từ 15:31 tới hết buổi | Báo "Camera USB lỗi hình" khoảng 3.600 lần/phút | Bắt đầu đúng lúc Video Capture Device 3 chạy, đều 60 lần/giây = mỗi khung hình một dòng cảnh báo | Có thể là báo động giả: camera chính chiếu 140 phút, không ai báo hình hỏng | Sửa phần mềm: C4 |
| A9 | 14:52, 15:03 | Phần mềm khởi động lại 2 lần buổi chiều | Người vận hành tự mở lại, hoặc phần mềm tự tắt | Chưa rõ: nhật ký bị ghi đè mỗi lần bật | Hỏi người vận hành. Sửa phần mềm: C6 |
| A10 | 18:52, 19:11 | Tiếng lên -1 dB và -2 dB, sát mức rè | Mixer hơi to lúc cao trào | Chắc | Giảm mixer một chút |

Các dòng iPhone / điện thoại "đang xem thì mất kết nối" là người xem tự thoát. Loạt cảnh báo lúc 21:08 là lúc dọn máy. Đều không phải lỗi.

## B. Lỗi trên hai máy dùng thử

| # | Máy, giờ | Chuyện gì | Nguyên nhân | Chắc tới đâu |
|---|---|---|---|---|
| B1 | Laptop cấu hình yếu, 17:42–17:50 | OBS bỏ 89,7% khung hình (6.813/7.598), CPU 100%, RAM trống có lúc 0,8 GB | Máy không có bộ nén NVIDIA dùng được, không nén hình kịp | Chắc |
| B2 | Laptop đó, 17:48:58 | Máy chủ hình không trả lời khoảng 30 giây | Máy quá tải | Có thể |
| B3 | Laptop đó | Không có tiếng | Chưa cắm đường tiếng | Có thể |
| B4 | Máy thử thứ hai, 18:08–18:09 | Link xem từ xa trễ khoảng 8–9 giây ở 480p | Đoạn hình dài 2 giây, trình phát chờ dư | Chắc (đã đo), kế hoạch ở T36 |
| B5 | Máy thử thứ hai, 18:08 | OBS hụt 21% khung hình trong chốc lát | Trùng lúc đo độ trễ bằng cách nặng máy | Có thể |

Laptop B1 chỉ nên làm máy trình chiếu hoặc máy xem, **không làm máy phát**.

## C. Đề nghị sửa phần mềm

**Đã sửa tối 24/12 (T37):** C1, C2, C3 và C9 (đợt 1). Còn lại chờ Daniel duyệt.

C3 đã tái hiện được bằng luồng thử ngừng gửi hình mà vẫn gửi tiếng: bản cũ báo "đang xem, mạng yếu" mãi, đúng như nhật ký A1 (45 phút không ngắt). Vì vậy A1 nhiều khả năng là **hình đứng hẳn**, không chỉ là mạng yếu. Chưa thử trên TV TCL thật.

| # | Việc | Vì sao | Ưu tiên |
|---|---|---|---|
| C1 | Nhận đúng TV TCL / BrowseHere là TV (`web/src/lib/detectDevice.ts`). Cần lấy User-Agent thật của TV: mở `/kiem-tra` trên TV rồi bấm gửi kết quả | Hết bị ép xem 480p, tên hiện đúng, chữ to cho remote | Cao |
| C2 | TV yếu mạng kéo dài thì tự đổi sang cách phát chịu được mạng yếu (HLS) như TV LG | Đang xem bản nhẹ mà vẫn yếu thì hiện không làm gì thêm, nên A1 kéo dài 45 phút | Cao |
| C3 | Phát hiện **hình đứng mà tiếng vẫn chạy** giữa buổi. `watchPlayback` chỉ nhìn đồng hồ phát nên có thể bỏ sót (đọc từ code, chưa tái hiện) | Có thể là lý do TV TCL đứng mà không tự phục hồi | Cao |
| C4 | Đếm lỗi camera theo từng thiết bị, bỏ loại cảnh báo lặp đều theo khung hình | A8 che mất lỗi camera thật | Vừa |
| C5 | TV LG lần đầu lên hình nhanh hơn, ghi lý do khi TV rớt | A4, A5 | Vừa |
| C6 | Giữ nhật ký các lần chạy trước thay vì ghi đè | Biết được phần mềm tự tắt hay người tắt (A9) | Vừa |
| C7 | Nút [Kết nối lại] cho từng thiết bị | Nút hiện nay làm mọi TV cùng tải lại, không dám bấm giữa lễ | Vừa |
| C8 | Báo trước khi phát nếu máy quá yếu, hoặc nguồn tiếng đang im | Bắt được B1, A2 trước giờ lễ | Vừa |
| C9 | Giảm độ trễ link xem từ xa | B4, chi tiết ở T36 trong `KE-HOACH-TRIEN-KHAI.md` | Vừa |

## D. Chuẩn bị cho lần sau

1. Kéo **dây mạng** cho TV TCL, TV LG và máy FreeShow.
2. Mở máy chính và thử tiếng **trước 1 tiếng**, đứng cạnh TV nghe thử.
3. Mỗi TV đặt tên riêng khi vào xem ("TV TCL", "TV LG") để nhận ra trong danh sách.
4. Chỉ **một máy** mở phần mềm phát, vì mỗi máy có link khác nhau.
5. TV TCL: máy chính cập nhật bản mới (có C1–C3) là dùng link bình thường. Vẫn đứng hình thì thêm `/?mode=hls` ở cuối link.

## E. Điều nhật ký không cho biết

- Lời bài hát có lên hình hay không khi nhận slide qua dây HDMI.
- Hình có sọc, mờ hay lệch tiếng không. Muốn biết phải hỏi người ngồi xem.
