# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-24 (sáng) — T30: test diện rộng trước đêm lễ, sửa TV đời cũ đen hình + 6 lỗi live + 5 chỗ giao diện

**Đã hoàn thành** (Daniel chốt phạm vi qua hộp câu hỏi):
- **TV Chrome < 108 (LG webOS 6…) bấm XEM LIVE là đen, vẫn có tiếng:** khung xem dùng `100svh` nên cao 0. Tái hiện bằng Chromium 79 và 86 thật, sửa xong hiện đủ màn chờ, hình, chữ chạy. Nhiều khả năng là nguyên nhân vụ TV LG 22/12 (bản sửa 23/12 chỉ đổi cách phát). `oldTvFallbacks` trong `web/vite.config.ts` lo phần CSS còn lại.
- Màn hình điều khiển: máy chính im 7 giây thì báo đỏ + khoá nút; chưa nối được thì tự thử lại, không hỏi PIN; OBS tự nối lại thì vẫn ghi đang phát; OBS treo / không chịu dừng thì báo lỗi.
- DỪNG PHÁT tắt luôn Facebook/YouTube. Gọi máy chủ hình có hạn 15 giây (TV, điện thoại không kẹt "Đang kết nối").
- FreeShow: wifi chớp không tắt lời; bị FreeShow ngắt thì tự nối lại; lời có chữ "chương trình", "mục sư" giữa bài vẫn hiện (106 slide thật không đổi kết quả).
- Giao diện: QR không đè link, nút phát ghim trên thanh tab, bảng trình chiếu thẳng cột + "Đang chọn"/"LÊN HÌNH", chữ cảnh báo 12px, `/kiem-tra` dùng được bằng remote.
- 650 test pass (thêm 13), tsc, lint, build. Server thật + OBS giả, MediaMTX thật + Edge đều đã chạy.

**Trạng thái hiện tại từng phần:** chưa thử TV LG thật (Daniel thử chiều 24/12 ở nhà thờ), chưa thử OBS thật với các lỗi treo / tự nối lại.

**Tìm thấy mà chưa sửa** (ngoài phạm vi đã duyệt):
- iPhone thoát toàn màn hình thì video tạm dừng, không tự chạy lại (`playback.ts`). Camera điện thoại bị cuộc gọi chiếm, mở lại lỗi 1 lần là thôi gửi tới khi tải lại trang (`useCameraSender.ts`).
- FreeShow đặt mật khẩu Stage rồi bỏ: phải tắt mở FreeShow. Đổi sang bài cùng số slide + cùng tên phần: lời bài cũ có thể hiện ~1 giây.
- Facebook ghi "Đang phát" sau 5 giây dù ffmpeg chưa chắc đã đẩy lên. OBS từ chối đổi nguồn thì báo "Máy chủ bị lỗi". Bàn âm thanh có thể còn tên nguồn vừa gỡ.
- Điện thoại khoá máy > 30 giây phải bấm "Vào lại".

**Bước tiếp theo:** Daniel duyệt lên `main`, máy nhà thờ cập nhật trước giờ lễ, thử TV LG: màn chờ phải có logo + đồng hồ; thử thêm `?mode=webrtc` (có hình thì TV đó hết trễ 5 giây, sửa `playRoute.ts` sau lễ).

**Quyết định quan trọng & lý do:** Daniel chọn sửa hết nhóm A + B trước 19:00; phần Facebook báo đúng trạng thái để sau lễ vì phải đổi cách theo dõi ffmpeg.

### 2026-12-24 (rạng sáng) — T29: khung Xem live không trễ, biểu tượng đưa cửa sổ đang mở lên, tắt phần mềm là dừng phát, camera 60 hình/giây

**Đã hoàn thành:**
- Xem live: chưa phát trước chỉ ~8 hình/giây; đang phát trễ 0,41 giây vì đi vòng qua nén + MediaMTX (chỉnh bộ đệm WebRTC cũng chỉ còn 0,27). Nay lấy thẳng từ OBS: 30 hình/giây đều 31–35 ms, trễ ~0,12 giây, bấm phát / dừng phát không khựng. OBS không bỏ khung nào khi vừa phát vừa chụp (240/240), thêm ~9% CPU của OBS. OBS hụt khung thì tự về cách cũ.
- Biểu tượng: 1,5 giây là cửa sổ đang mở lên trước; lỡ đóng 2,8 giây; máy chủ hình chết / đổi mạng thì khởi động lại 17 giây, vẫn 1 cửa sổ.
- Tắt phần mềm = dừng phát: bấm X lúc đang phát thì 10 giây sau dừng + tắt; F5 hoặc mở lại kịp thì vẫn phát.
- Điện thoại làm camera: 30/60 hình/giây tuỳ máy. Galaxy Z Fold4 của Daniel chỉ báo 30 cho trình duyệt: trang nay dò từng ống kính, mục "Chi tiết kỹ thuật" hiện số liệu máy báo (chờ Daniel gửi ảnh để biết ống kính nào được 60).
- Chữ người dùng nhìn thấy: bỏ "web", "trang điều khiển", "Tải lại trang", gọi là "màn hình điều khiển" / "phần mềm" (mandatory-rules mục 8).
- Agent code-reviewer nêu 4 lỗi, đã sửa hết (OBS treo làm kẹt việc tắt; tab trình duyệt thường bị tính là cửa sổ phần mềm; đóng cửa sổ lúc chưa phát vẫn hẹn giờ; OBS treo thì biểu tượng không chữa được).

**Trạng thái hiện tại từng phần:** chưa thử máy nhà thờ, điện thoại thật quay 60. Máy nhà thờ yếu hơn thì hình xem trước tự thưa lại.

**Bước tiếp theo:** đã lên `main` (Daniel duyệt). Cập nhật máy nhà thờ, thử mở / phát / tắt vài lần trước giờ lễ.

**Quyết định quan trọng & lý do:** Daniel chọn bấm X lúc đang phát cũng dừng và tắt hết (em đã báo rủi ro lỡ tay). Đang phát thì chỉ máy chính lấy hình thẳng từ OBS, máy khác vẫn qua máy chủ hình để dành wifi cho TV. Bật tiếng thì dùng video cho khớp tiếng.

### 2026-12-23 (khuya) — T28: cửa sổ chờ thay cmd, hướng dẫn người mới, xem trước mượt, camera điện thoại 4K + zoom, toast mới

**Đã hoàn thành:**
- "Xem live giật mà OBS không sao" trên máy dev: do **chưa phát**, khung xem trước chỉ chụp 1 hình/giây. Lúc phát đo được 30 hình/giây, không rớt (450/450 khung trong 15 giây). Sửa: máy chính ~8 hình/giây (đo thật 7,8), dòng chữ dưới "Xem live" nói rõ TV đang ở màn chờ.
- Cửa sổ chờ WPF (`scripts/man-hinh-cho*.ps1`, `lib/giao-dien.ps1`, `lib/phan-mem.ps1`): script cũ chạy ẩn, báo từng bước; hỏng thì về cửa sổ đen.
- Hướng dẫn 7 bước (`components/control/guide/`), điện thoại làm camera (độ nét theo máy tới 4K, zoom, ống kính, hiện cỡ đang gửi thật).
- Toast: chữ dính viền là lỗi chỉ có ở bản dựng (gỡ `@layer` làm `padding:0` thắng CSS sonner tự chèn), vẽ lại bằng lớp Tailwind.
- OBS bị tắt ngang thì lần sau đứng chờ hộp Safe Mode (OBS 33 bỏ `--disable-shutdown-check`; tối nay chờ hơn 5 phút): xoá dấu `.sentinel\run_*` trước khi mở OBS; bấm Mở lại lúc đang phát thì dừng phát trước (24 → 10 giây, OBS đóng êm).
- Thử thật ở `C:\LiveStream`: cài lần đầu 76 giây; mở 15 giây; cập nhật từ bản 43c43c2 (cách cũ) và từ bản mới ~80 giây; bấm mở / cập nhật lúc đang phát không mất sóng.

**Trạng thái hiện tại từng phần:**
- Chưa thử: điện thoại thật (zoom, 4K, iPhone), nút CÀI TỰ ĐỘNG trên máy thiếu phần mềm thật, máy nhà thờ.
- Chưa kết luận được vụ giật ở nhà thờ 22/12.

**Bước tiếp theo:** đã lên `main` (Daniel duyệt). Cập nhật máy nhà thờ, mở / tắt thử vài lần trước giờ lễ 24/12.

**Quyết định quan trọng & lý do:** Daniel chốt: cửa sổ có từng bước cho cả mở, cập nhật, cài · chỉ báo phần mềm khi thiếu · hướng dẫn chỉ thẳng vào nút, chữ đơn giản · lên máy nhà thờ trước đêm 24. Chỉ thiếu OBS thì cho Bỏ qua, để trang điều khiển và TV vẫn mở được như trước.
