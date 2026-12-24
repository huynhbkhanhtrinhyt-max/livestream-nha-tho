# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-24 (trưa) — T35: cửa sổ điều khiển giống phần mềm, theo dõi buổi lễ, link xem từ xa

**Đã hoàn thành** (Daniel chốt qua hộp câu hỏi):
- Chặn phím tắt trình duyệt, chuột phải, Ctrl + lăn chuột, thả file ở `/dieu-khien`. Ctrl+W và thả nhầm file trước đây làm mất màn hình điều khiển (đang phát thì 10 giây sau tự dừng). Đã thử trên bản dựng bằng Edge riêng.
- `liveMonitor.ts`: máy nhà thờ cập nhật xong là tự gửi nhật ký đã mã hoá qua ntfy.sh về máy Daniel. Đã thử thật gửi → nhận → giải mã. Trước đây nhật ký bị ghi đè mỗi lần bật lại.
- `/init`: sửa chỗ CLAUDE.md, mock-strategy lệch với code. 706 test pass.

- **Đợt 2, link xem từ xa** (tối đa 5 người, duyệt hoặc mật khẩu, cho thoát, đổi link) trong thẻ FB/YT. Đã thử thật qua internet bằng Edge + máy chủ hình riêng: có hình + tiếng, đổi 480p / 720p / 1080p giữa chừng được, từ internet không vào được `/dieu-khien` và API. Chưa thử iPhone/Android thật, chưa thử 5 người cùng lúc. 721 test pass.

- Ô tên ở trang xem từ xa: ví dụ đổi từ "Cô Hoa" thành "Nguyễn Văn A" (Daniel yêu cầu 17:50).
- **Chờ Daniel duyệt sau lễ:** TV TCL (trình duyệt BrowseHere) xem được, nhưng tự nhận là iPad nên bị coi là điện thoại và xem bản 480p. Tạm tránh bằng `/?quality=high`; sửa hẳn ở `detectDevice.ts` (nhận ra `tclwebkit` / `TCL/`).

**Trạng thái hiện tại từng phần:** giao diện máy dev dựng lại 13:36, server còn chạy bản `f840903` tới khi Daniel bấm biểu tượng. Nhật ký OBS máy dev 12:19–12:57 có ~200 lỗi giải mã camera USB (dây chập chờn như sáng nay).

**Bước tiếp theo:** thử link xem từ xa trên điện thoại thật; dựng lại PDF hướng dẫn sử dụng (mới sửa file .md, mục 3.0). Sau lễ: gỡ phần theo dõi (cách gỡ ở đầu `liveMonitor.ts`).

**Quyết định quan trọng & lý do:** thấy lỗi thì báo Daniel lỗi gì trước, đồng ý mới sửa và đưa lên `main`; sau 18:45 ngày 24/12 không tự đẩy `main`. Kho code công khai nên nhật ký phải mã hoá bằng khoá công khai, không giấu được mã kênh trong code.

### 2026-12-24 (sáng, sau T32) — T33 + T34: xoay nguồn, giảm độ nét điện thoại, báo lời về chậm, cửa sổ logo cho laptop PowerPoint

**Đã hoàn thành** (Daniel chốt giao diện qua hộp câu hỏi, dặn xong thì đẩy cả `dev` lẫn `main`):
- **FreeShow nhận lời chậm** (Daniel báo 07:36, tưởng do Zalo): điện thoại làm camera gửi 4K (đo 16,7 Mbps) làm nghẽn wifi: máy FreeShow mất 52% gói, trễ 421 ms, rớt 9 lần từ 07:35:48 tới 07:39:11; điện thoại ngừng gửi 07:39:20 là mất 0%, hết rớt. Zalo ở máy chính chạy dây mạng nên không liên quan; chưa loại trừ Zalo trên chính laptop FreeShow.
- Nút nguồn: mỗi nguồn 1 hàng, ⟳ + ô số độ; điện thoại hiện "4K · 30 hình/giây", "Dùng nhiều wifi", hàng Độ nét tối đa. Giảm độ nét thử bằng video thật (camera giả): 0,6 giây tới OBS, hình đứng lâu nhất 59 ms.
- Dòng vàng "Lời bài hát đang về chậm" + lý do + nút giảm điện thoại.
- `Gui-loi-bai-hat.cmd`: cửa sổ logo, ngừng gửi là lời tắt ngay (trước phải chờ 15 giây).

**Trạng thái hiện tại từng phần:** chưa thử trên máy thật: xoay camera USB trong OBS (OBS máy dev đang phát, mật khẩu trong cấu hình OBS khác mật khẩu phần mềm đang dùng nên không đọc thử được), laptop với PowerPoint thật. Ảnh tổng quan trong PDF (`dk-san-sang`, `dk-dang-phat`) còn kiểu nút nguồn cũ.

**Bước tiếp theo:** Daniel tắt/bật lại hệ thống trên máy dev bằng bản mới, cập nhật máy nhà thờ, tải lại file gửi lời trên laptop PowerPoint, cắm dây mạng cho máy FreeShow trước giờ lễ.

### 2026-12-24 (sáng, sau T30) — T31: màn hình điều khiển tự báo "Phiên điều khiển đã hết hạn" giữa buổi live; camera USB sọc hồng

**Đã hoàn thành:**
- **Hết hạn giữa buổi live** (Daniel gặp 06:48 trên máy dev, đang phát): cửa sổ phần mềm bị thu nhỏ / che thì Edge ghìm đồng hồ của trang. Đo trên Edge thật của máy: ~70 giây sau khi thu nhỏ, `control:ping` giãn từ 10 lên 45–60 giây, quá hạn 30 giây của server. Trước T29 khung Xem live dùng video WebRTC lúc đang phát nên được Edge miễn; nay lấy hình thẳng từ OBS nên không còn (suy ra từ luật của Chromium, chưa đo riêng).
- Sửa: server coi `pong` (trình duyệt tự trả lời ping 15 giây, không bị ghìm) là máy còn sống (`ws/hub.ts`). Hết hạn thật (máy ngủ, mất wifi, server bật lại) thì trang tự vào lại 1 lần (`lib/sessionReentry.ts`).
- Đã thử bằng màn hình điều khiển thật trong Edge: khuất 80 giây vẫn còn phiên, hết hạn thì tự vào lại, bị cho thoát thì không.
- **Camera USB nửa dưới hồng/tím:** không phải lỗi phần mềm. Nhật ký OBS có hơn 2.000 lỗi giải nén MJPEG từ 06:45 tới 06:50 (các lần trước 0–6), cài đặt camera không đổi, 07:01 hình lại sạch: dây / đầu cắm USB chập chờn. Đã thêm cách xử lý vào hướng dẫn sử dụng + PDF.
- **T32, cửa sổ chờ lúc mở phần mềm** (Daniel: chữ "Dọn phần mềm cũ" nghe như đang quét máy cá nhân): bước đầu đổi thành "Chuẩn bị khởi động"; câu "Không thấy … đang chạy" (`stop-all.ps1`) chỉ còn ghi nhật ký; bỏ "cho sạch"; sửa cả hướng dẫn sử dụng + PDF; thêm luật chữ vào mandatory-rules mục 8. Việc script làm không đổi. T32 mới ở `dev`.

**Trạng thái hiện tại từng phần:** đã lên `main` (Daniel duyệt), máy dev đã bật lại bằng bản mới lúc 07:12. Thử trên hệ thống thật: thu nhỏ cửa sổ 135 giây vẫn còn phiên; trên Edge thật `control:ping` giãn 60 giây, `pong` đều 15–16 giây. Camera sau khi bật lại chưa có lỗi nào (mới ~3 phút).

**Bước tiếp theo:** Daniel cắm lại / đổi dây camera rồi phát thử 10 phút. Máy nhà thờ cập nhật trước giờ lễ.
