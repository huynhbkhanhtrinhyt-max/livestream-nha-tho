# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-24 (sáng, sau T30) — T31: màn hình điều khiển tự báo "Phiên điều khiển đã hết hạn" giữa buổi live; camera USB sọc hồng

**Đã hoàn thành:**
- **Hết hạn giữa buổi live** (Daniel gặp 06:48 trên máy dev, đang phát): cửa sổ phần mềm bị thu nhỏ / che thì Edge ghìm đồng hồ của trang. Đo trên Edge thật của máy: ~70 giây sau khi thu nhỏ, `control:ping` giãn từ 10 lên 45–60 giây, quá hạn 30 giây của server. Trước T29 khung Xem live dùng video WebRTC lúc đang phát nên được Edge miễn; nay lấy hình thẳng từ OBS nên không còn (suy ra từ luật của Chromium, chưa đo riêng).
- Sửa: server coi `pong` (trình duyệt tự trả lời ping 15 giây, không bị ghìm) là máy còn sống (`ws/hub.ts`). Hết hạn thật (máy ngủ, mất wifi, server bật lại) thì trang tự vào lại 1 lần (`lib/sessionReentry.ts`).
- Đã thử bằng màn hình điều khiển thật trong Edge: khuất 80 giây vẫn còn phiên, hết hạn thì tự vào lại, bị cho thoát thì không.
- **Camera USB nửa dưới hồng/tím:** không phải lỗi phần mềm. Nhật ký OBS có hơn 2.000 lỗi giải nén MJPEG từ 06:45 tới 06:50 (các lần trước 0–6), cài đặt camera không đổi, 07:01 hình lại sạch: dây / đầu cắm USB chập chờn. Đã thêm cách xử lý vào hướng dẫn sử dụng + PDF.
- **T32, cửa sổ chờ lúc mở phần mềm** (Daniel: chữ "Dọn phần mềm cũ" nghe như đang quét máy cá nhân): bước đầu đổi thành "Chuẩn bị khởi động"; câu "Không thấy … đang chạy" (`stop-all.ps1`) chỉ còn ghi nhật ký; bỏ "cho sạch"; sửa cả hướng dẫn sử dụng + PDF; thêm luật chữ vào mandatory-rules mục 8. Việc script làm không đổi. T32 mới ở `dev`.

**Trạng thái hiện tại từng phần:** đã lên `main` (Daniel duyệt), máy dev đã bật lại bằng bản mới lúc 07:12. Thử trên hệ thống thật: thu nhỏ cửa sổ 135 giây vẫn còn phiên; trên Edge thật `control:ping` giãn 60 giây, `pong` đều 15–16 giây. Camera sau khi bật lại chưa có lỗi nào (mới ~3 phút).

**Bước tiếp theo:** Daniel cắm lại / đổi dây camera rồi phát thử 10 phút. Máy nhà thờ cập nhật trước giờ lễ.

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
