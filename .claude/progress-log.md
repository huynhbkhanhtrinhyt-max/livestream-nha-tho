# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-31 — T57: hết giật khi đổi PowerPoint ↔ FreeShow, phần trăm tải FreeShow, hết chớp cửa sổ đen

**Đã hoàn thành** (chi tiết ở mục T57 của kế hoạch):
- Đổi PowerPoint ↔ FreeShow trên live: giật 11/12 → 0. Đo cả lúc chưa mở OBS, đang phát, bật cửa sổ nhỏ, FreeShow đang mở.
- Sửa lỗi có sẵn: bật lại phần mềm lúc đang có slide thì bài cũ kẹt trên máy chiếu, live đen.
- FreeShow có phần trăm chuẩn bị từng mục; mở và cập nhật không còn cửa sổ đen; thêm công cụ `scripts/do-giat.mjs`. /init: rule phủ đủ các file mới.
- Daniel gửi video: 3 khung bên phải của màn hình điều khiển nhảy mỗi 5 giây, do dòng phần trăm FreeShow loé lên cả khi không có gì phải đọc. Đã sửa, đo lại 0 lần.

**Trạng thái:** Daniel yêu cầu đưa lên `main` 31/12. Chưa thử với camera thật, bài hát có video nền, máy nhà thờ.

**Bước tiếp theo:** cập nhật máy nhà thờ rồi thử. Cập nhật hướng dẫn sử dụng + PDF. Sau đó C8 (báo tiếng im trước khi phát).

**Quyết định quan trọng & lý do:** sửa phần hình là phải tự đo giật trước khi báo xong (Daniel chốt), vì nhiều lần sửa chỗ này lại hỏng chỗ kia.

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
