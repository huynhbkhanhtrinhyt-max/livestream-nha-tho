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

## 4. Máy xem live (TV, laptop, điện thoại): không cần cài gì
- Chỉ cần **trình duyệt có sẵn** (trình duyệt của Smart TV, Chrome/Edge trên laptop, điện thoại) và **cùng mạng** với máy chính.
- Lấy **link xem live** trên trang người vận hành (nút **Sao chép**), gửi qua Zalo/tin nhắn, hoặc gõ thẳng vào trình duyệt (ví dụ `http://192.168.1.10`).
- Mở link → nhập **tên thiết bị** (ví dụ "TV Tầng 2") → bấm **XEM LIVE**. Máy tự nhớ tên, lần sau chỉ cần bấm **XEM LIVE**.
- Laptop cắm TV bằng dây HDMI: tắt chế độ ngủ (Cài đặt → Hệ thống → Nguồn → Màn hình và chế độ ngủ → Không bao giờ).
- Smart TV: mở link xong thì **lưu dấu trang** để lần sau mở nhanh bằng remote.
- Mở thêm trang `/kiem-tra` (ví dụ `http://192.168.1.10/kiem-tra`) trên từng TV để gửi kết quả kiểm tra về máy chính.

## 5. Kiểm tra sau khi cài
- Bấm đúp **PHÁT SÓNG GIÁNG SINH** → trang điều khiển mở ra → **BẮT ĐẦU PHÁT**.
- TV các tầng thấy hình, nghe tiếng, trễ dưới 1 giây.
- Link dự phòng: `http://<IP máy chính>:8889/live`.
