# Hướng dẫn cài đặt (cho anh Daniel / người kỹ thuật)

> Mã PIN không ghi trong tài liệu này (repo công khai): hỏi anh Daniel. Ảnh chụp màn hình sẽ bổ sung sau.

## 1. Chuẩn bị mạng (làm trước khi cài)
- **Máy chính nên cắm dây mạng** vào router chính (ổn định nhất, nhất là lễ đông người). Không có dây thì dùng wifi được (Daniel chốt 16/12): bắt **wifi chính** (không phải wifi khách), ưu tiên **5 GHz**, đặt gần router; khoảng **4–5 TV trở xuống**; giữ chỗ IP cho **wifi** của máy (khác địa chỉ với dây mạng). TV hay giật thì chuyển sang dây. Khi đó 4G dự phòng chỉ dùng được qua cáp USB.
- **Giữ chỗ IP** (DHCP reservation) cho máy chính, TV/laptop xem, điện thoại người vận hành.
- Mọi tầng phải **cùng dải IP** với máy chính. Tầng nào khác dải thì chuyển router tầng đó sang **AP mode** (hoặc cắm dây vào cổng LAN thay vì WAN).
- Tắt **client isolation** trên wifi chính.
- Lúc đông người:
  - **Ưu tiên băng thông** (QoS) cho máy chính + TV.
  - Bật **wifi khách** cho giáo dân (giới hạn ~2 Mbps/máy, thời gian thuê IP 1 giờ).
  - TV gần router thì **cắm dây**.
- Đo **speedtest upload** trên máy chính (cần ≥ 5 Mbps cho Facebook/YouTube). Chuẩn bị 1 điện thoại 4G/5G dự phòng.

### Internet nhà thờ yếu: cho Facebook/YouTube đi qua 4G (người kỹ thuật làm)
TV vẫn xem bình thường vì TV đi mạng nội bộ qua dây. Chỉ phần Internet (Facebook/YouTube) đi qua điện thoại.
1. Cắm điện thoại vào máy chính bằng cáp USB, bật **Chia sẻ Internet qua USB** (USB tethering) trên điện thoại. Hoặc cho máy chính vào wifi điểm phát sóng của điện thoại (máy chính **vẫn cắm dây** mạng nhà thờ).
2. Mở **PowerShell**, chạy: `powershell -ExecutionPolicy Bypass -File C:\LiveStream\scripts\uu-tien-4g.ps1 on` → bấm **Yes** khi Windows hỏi quyền.
3. Thấy đúng là: dòng xanh **"Internet: tốt, đang đi qua …"** (tên card của điện thoại) và **"IP mạng nội bộ của máy chính: …"**. Mở thử link xem live trên 1 TV.
4. Xong lễ, **khi điện thoại vẫn đang cắm**: chạy lại lệnh trên nhưng thay `on` bằng `off`.

## 2. Cài máy chính (phòng nhóm chính)
Cần: Windows 10/11, có internet, khoảng 20 phút. Dùng **tài khoản Windows có quyền quản trị (Admin)**, và dùng luôn tài khoản đó để phát live (OBS và biểu tượng Desktop gắn với tài khoản này).

1. Trên máy chính, mở trang `https://github.com/huynhbkhanhtrinhyt-max/livestream-nha-tho/blob/main/scripts/Cai-dat.cmd` → bấm nút **Download raw file** (mũi tên tải xuống, góc phải phía trên khung chữ).
   - Edge báo file có thể gây hại → bấm **Giữ lại** (Keep).
   - Thấy đúng là: file `Cai-dat.cmd` nằm trong thư mục **Tải xuống** (Downloads).
2. Bấm đúp `Cai-dat.cmd`.
   - Windows báo "Windows đã bảo vệ PC của bạn" (Windows protected your PC) → bấm **Thông tin thêm** (More info) → **Vẫn chạy** (Run anyway).
   - Windows hỏi quyền quản trị → bấm **Có** (Yes).
3. Cửa sổ **"Cài đặt Live Nhà Thờ"** tự chạy 8 bước, không hỏi gì thêm:
   - Cài Git, Node.js, OBS (phần nào có rồi thì bỏ qua).
   - Tải phần mềm về `C:\LiveStream`, tải MediaMTX và FFmpeg, cài thư viện, dựng trang web.
   - Mở tường lửa cho TV và điện thoại.
   - Cho trang web điều khiển OBS (bật OBS WebSocket, mật khẩu tự tạo, không cần chép). **OBS đang mở** thì cửa sổ nhắc: tắt OBS rồi bấm Enter.
   - Tạo 2 biểu tượng trên Desktop: **BẬT HỆ THỐNG LIVE**, **CẬP NHẬT PHẦN MỀM**.
   - **Không** tự chạy khi bật máy.
4. Thấy đúng là: dòng xanh **"CÀI ĐẶT XONG"**, kèm **IP máy chính** và **Link xem live** (ví dụ `http://192.168.1.10`). Ghi lại link này, bấm Enter để đóng.
5. Bấm đúp **BẬT HỆ THỐNG LIVE** → trang điều khiển mở ra → menu ☰ → **Cài đặt**: dán stream key Facebook/YouTube (mục 3), sửa chữ màn chờ.
6. Dựng cảnh OBS theo [OBS-HUONG-DAN.md](OBS-HUONG-DAN.md).

Lưu ý:
- Mã PIN để điện thoại vào trang điều khiển: hỏi anh Daniel.
- Chạy lại `Cai-dat.cmd` nhiều lần không sao (phần đã xong thì bỏ qua). Đang phát sóng thì bộ cài từ chối.
- Có lỗi: chữ đỏ + "Hãy chụp màn hình này gửi anh Daniel". Nhật ký nằm ở `C:\LiveStream\logs\cai-dat.log`.
- Bước OBS WebSocket không tự làm được: mở OBS → Tools (Công cụ) → WebSocket Server Settings (Cài đặt máy chủ WebSocket) → tick **Enable WebSocket server** (Bật máy chủ WebSocket), Server Port (Cổng) **4455**, tick **Enable Authentication** (Bật xác thực) → OK.
- Lỡ xoá biểu tượng trên Desktop: bấm đúp `C:\LiveStream\scripts\Cai-dat.cmd` để tạo lại.

### Cập nhật phần mềm
- Bấm đúp **CẬP NHẬT PHẦN MỀM** khi anh Daniel báo có bản mới. **Đang phát sóng thì không cập nhật được** (cửa sổ báo "Dừng phát rồi thử lại").
- Cửa sổ tự tắt hệ thống live, tải bản mới, dựng lại trang web. Thấy đúng là: **"Xong (bản …)"**. Bấm **BẬT HỆ THỐNG LIVE** khi cần phát.
- Cửa sổ báo "Gọi anh Daniel" thì chụp màn hình gửi anh Daniel, không tự sửa gì.

## 3. Lấy stream key cố định Facebook / YouTube
- Facebook: dùng **khoá luồng cố định** (persistent stream key). Các bước chi tiết sẽ bổ sung.
- YouTube Studio: lấy stream key ở mục phát trực tiếp. Các bước chi tiết sẽ bổ sung.
- Dán vào **trang điều khiển** trên máy chính: menu ☰ → **Cài đặt**. Không cần mở file nào.
- **Không** gửi key qua tin nhắn công khai, **không** đưa lên GitHub.

## 4. Máy xem live (TV, laptop, điện thoại): không cần cài gì
- Chỉ cần **trình duyệt có sẵn** (trình duyệt của Smart TV, Chrome/Edge trên laptop, điện thoại) và **cùng mạng** với máy chính.
- Lấy **link xem live** trên trang người vận hành (nút **Sao chép**), gửi qua Zalo/tin nhắn, hoặc gõ thẳng vào trình duyệt (ví dụ `http://192.168.1.10`).
- Mở link → nhập **tên thiết bị** (ví dụ "TV Tầng 2") → bấm **XEM LIVE**. Máy tự nhớ tên, lần sau chỉ cần bấm **XEM LIVE**.
- Laptop cắm TV bằng dây HDMI: tắt chế độ ngủ (Cài đặt → Hệ thống → Nguồn → Màn hình và chế độ ngủ → Không bao giờ).
- Smart TV: mở link xong thì **lưu dấu trang** để lần sau mở nhanh bằng remote.
- Mở thêm trang `/kiem-tra` (ví dụ `http://192.168.1.10/kiem-tra`) trên từng TV để gửi kết quả kiểm tra về máy chính.

## 5. Kiểm tra sau khi cài
- Bấm đúp **BẬT HỆ THỐNG LIVE** → cửa sổ nhỏ "Đang khởi động hệ thống live…" (khoảng nửa phút, tự đóng) → OBS mở thu nhỏ ở góc dưới bên phải → trang điều khiển mở thành cửa sổ riêng → **BẮT ĐẦU PHÁT**.
- TV các tầng thấy hình, nghe tiếng, trễ dưới 1 giây.
- Link dự phòng: `http://<IP máy chính>:8889/live`.

## 6. Thử hạ tầng trên máy chính (T2, trước khi có bộ cài)
Dùng để kiểm tra mạng nhà thờ khi **chưa có OBS/camera**. Cần sẵn: Node.js, FFmpeg (`powershell -ExecutionPolicy Bypass -File scripts\tai-ffmpeg.ps1`), code đã tải về và đã chạy `npm ci` rồi `npm run build` trong thư mục LiveStream.

Mở **PowerShell** trong thư mục LiveStream, chạy lần lượt từng dòng:

1. Tải MediaMTX: `powershell -ExecutionPolicy Bypass -File scripts\tai-mediamtx.ps1`
2. Mở tường lửa (bấm **Yes** khi Windows hỏi quyền): `powershell -ExecutionPolicy Bypass -File scripts\open-firewall.ps1`
3. Bật hệ thống: `powershell -ExecutionPolicy Bypass -File scripts\start-all.ps1`. Màn hình in ra **Link xem live** (ví dụ `http://192.168.1.10`).
4. Phát hình thử (sọc màu + tiếng bíp): `powershell -ExecutionPolicy Bypass -File scripts\test-stream.ps1`. Để cửa sổ này chạy; bấm **Ctrl+C** khi muốn dừng.
5. Trên laptop/điện thoại **ở tầng khác**, mở `http://<IP máy chính>:8889/live` (trang xem có sẵn của MediaMTX): phải thấy sọc màu, nghe tiếng bíp, trễ dưới 1 giây. Được như vậy là **đường dự phòng** đã chạy.
6. Tắt hết: `powershell -ExecutionPolicy Bypass -File scripts\stop-all.ps1`

- Trang xem live của mình (`http://<IP máy chính>`) chưa hiện hình thật ở bước này (phần phát hình làm ở T4). Bước 5 dùng trang có sẵn của MediaMTX.
- Tầng khác không mở được: trên laptop đó chạy `ping <IP máy chính>`. Không ping được thì xem lại mục 1 (cùng dải IP, tắt client isolation).
- Script báo cổng 80 bận: mở file `.env`, thêm dòng `PORT=3000`, chạy lại bước 2 và 3; link xem live lúc đó có thêm `:3000`.
- Có lỗi: xem `logs\start-all.log`, `logs\mediamtx.log`, `logs\server.log`, chụp màn hình gửi anh Daniel.
