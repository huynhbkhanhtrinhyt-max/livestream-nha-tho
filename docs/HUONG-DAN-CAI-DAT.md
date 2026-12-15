# Hướng dẫn cài đặt (cho anh Daniel / người kỹ thuật)

> **Bản khung.** Nội dung đầy đủ kèm ảnh chụp màn hình sẽ viết ở **T10**. Mã PIN không ghi trong tài liệu này (repo công khai): hỏi anh Daniel.

## 1. Chuẩn bị mạng (làm trước khi cài)
- **Máy chính cắm dây mạng** vào router chính. Không dùng wifi cho máy chính.
- **Giữ chỗ IP** (DHCP reservation) cho máy chính, TV/laptop xem, điện thoại người vận hành.
- Mọi tầng phải **cùng dải IP** với máy chính. Tầng nào khác dải thì chuyển router tầng đó sang **AP mode** (hoặc cắm dây vào cổng LAN thay vì WAN).
- Tắt **client isolation** trên wifi chính.
- Lúc đông người:
  - **Ưu tiên băng thông** (QoS) cho máy chính + TV.
  - Bật **wifi khách** cho giáo dân (giới hạn ~2 Mbps/máy, thời gian thuê IP 1 giờ).
  - TV gần router thì **cắm dây**.
- Đo **speedtest upload** trên máy chính (cần ≥ 5 Mbps cho Facebook/YouTube). Chuẩn bị 1 điện thoại 4G/5G dự phòng; cách dùng script `uu-tien-4g.ps1` sẽ ghi ở đây.

## 2. Cài máy chính (phòng nhóm chính)
- Tải `scripts/Cai-dat.cmd` từ GitHub → bấm đúp → bấm **Yes** khi Windows hỏi quyền.
- Script tự làm:
  - Cài Git, Node.js, FFmpeg, OBS.
  - Tải code về `C:\LiveStream` và tải MediaMTX.
  - Mở firewall, bật OBS WebSocket.
  - Tạo 2 biểu tượng Desktop: **PHÁT SÓNG GIÁNG SINH**, **CẬP NHẬT PHẦN MỀM**.
- Script hỏi: giờ bắt đầu chương trình, stream key Facebook/YouTube (Enter để bỏ qua).
- Sau khi cài: dựng cảnh OBS theo [OBS-HUONG-DAN.md](OBS-HUONG-DAN.md).

## 3. Lấy stream key cố định Facebook / YouTube
- Facebook: dùng **khoá luồng cố định** (persistent stream key). Các bước chi tiết sẽ bổ sung.
- YouTube Studio: lấy stream key ở mục phát trực tiếp. Các bước chi tiết sẽ bổ sung.
- Dán vào file `.env` trên máy chính. **Không** gửi key qua tin nhắn công khai, **không** đưa lên GitHub.

## 4. Cài laptop xem ở các tầng
- Tải `scripts/Cai-dat-may-xem.cmd` → bấm đúp → nhập **IP máy chính** + chọn **tầng**.
- Có biểu tượng **XEM LIVE**: tự chờ máy chính sẵn sàng rồi mở toàn màn hình, có tiếng. Thoát bằng **Alt+F4**.
- Tuỳ chọn: tự mở khi bật máy.

## 5. Smart TV
- Mở trình duyệt TV, vào **link xem live** (sao chép từ trang điều khiển ở máy chính), chọn tầng, **lưu dấu trang**.
- Mở `/kiem-tra` trên từng TV để gửi kết quả kiểm tra về máy chính.

## 6. Kiểm tra sau khi cài
- Bấm đúp **PHÁT SÓNG GIÁNG SINH** → trang điều khiển mở ra → **BẮT ĐẦU PHÁT**.
- TV các tầng thấy hình, nghe tiếng, trễ dưới 1 giây.
- Link dự phòng: `http://<IP máy chính>:8889/live`.
