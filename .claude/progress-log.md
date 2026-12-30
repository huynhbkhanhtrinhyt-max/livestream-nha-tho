# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-30 (khuya) — T56: đổi bài PowerPoint hết loé, hiện phần trăm chuẩn bị, phần mềm tự về màn hình chính, cửa sổ nhỏ sát góc

**Đã hoàn thành** (chi tiết ở mục T56 của kế hoạch):
- Đổi bài lúc đang live + bật cửa sổ nhỏ: loé slide cũ 8/8 lần → 0/8.
- Vòng xoay + phần trăm; bấm bài chưa xong thì chờ rồi tự chiếu; các bài còn lại được mở nốt lúc slide đứng yên.
- Kéo phần mềm sang máy chiếu lúc đang chiếu thì tự về; cửa sổ nhỏ ôm sát hình. Đối chiếu CLAUDE.md với code (/init).

**Trạng thái:** trên `dev`, chưa lên `main`. Đã phát thử trên hệ thống thật của máy dev với OBS, 10 file PowerPoint thật, 2 màn hình, bài FreeShow tự chiếu; chưa thử với FreeShow đang mở, camera thật.

**Bước tiếp theo:** Daniel thử rồi duyệt lên `main`. Cập nhật hướng dẫn sử dụng + PDF. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** đang chiếu vẫn mở sẵn bài khác (đảo quy tắc 29/12) nhưng chỉ khi slide đứng yên 4 giây, vì ngừng hẳn thì bấm chiếu sớm là khựng cả buổi.

### 2026-12-30 — T55: slide toàn màn hình thì camera / video hiện ở cửa sổ nhỏ

**Đã hoàn thành** (chi tiết ở mục T55 của kế hoạch):
- Hàng [Tắt] [Bật] + góc + cỡ dưới khung Xem live, TV, FB/YT và máy chiếu đều thấy. Thôi toàn màn hình thì hình to lại.
- Bổ sung CLAUDE.md (test nạp script, xem-xa.yml, thư mục chỉ có ở máy dev).

**Trạng thái:** trên `dev`, chưa lên `main`. Đã thử với PowerPoint thật, 2 màn hình, OBS 33.0.3 bản riêng; chưa thử camera thật, FreeShow, dây HDMI.

**Bước tiếp theo:** Daniel thử rồi duyệt. Thêm mục này vào hướng dẫn sử dụng + PDF. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** cửa sổ nhỏ là bản sao trong 1 cảnh phụ, không dời nguồn gốc, để tắt đi là hình về y như cũ kể cả khi phần mềm bị tắt ngang.

### 2026-12-29 (chiều tối) — T54: hết nhấp nháy khi cắm HDMI, tự nhận biết cắm / rút HDMI

**Đã hoàn thành** (chi tiết ở mục T54 của kế hoạch):
- Đổi bài PowerPoint: slide đè lên gương 5 lần / 16 lần đổi → 0; hiệu ứng mờ dần có lại (tấm che hỏng ngầm từ T53).
- Rút HDMI: khung Xem live không còn đứng hình, slide không che màn hình điều khiển. Cắm lại: slide tự về máy chiếu.
- Đối chiếu CLAUDE.md với code.

**Trạng thái:** đã lên `main` theo lời Daniel (T50 → T54). Đã thử trên hệ thống thật của máy dev với OBS, PowerPoint, 2 màn hình; rút / cắm giả lập bằng DisplaySwitch, chưa thử với FreeShow.

**Bước tiếp theo:** Daniel rút / cắm dây thật. Viết lại hướng dẫn sử dụng + PDF. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** script có C# nạp lỗi thì im lặng bỏ qua, nên thêm test nạp thử thay vì tin là nó chạy.
