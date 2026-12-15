# Live Giáng sinh: phát hình và tiếng tới TV các tầng

Phần mềm này đưa **hình từ camera và tiếng từ mixer** ở phòng nhóm chính tới **TV ở các tầng và khu ngoài trời** qua mạng wifi/dây mạng của nhà thờ. Hình trên TV chậm chưa tới 1 giây so với thực tế. Không cần internet để xem trong nhà thờ. Nếu có internet, phần mềm còn phát được lên **Facebook** và **YouTube**.

> Phần mềm đang được hoàn thiện cho đêm **24/12/2026**. Các file cài đặt trong thư mục `scripts/` sẽ có ở bản hoàn chỉnh.

## Cần chuẩn bị

- **Máy tính phòng chính** (Windows 10/11), **cắm dây mạng** vào router của nhà thờ. Mixer nối qua soundcard và camera cắm vào máy này.
- **TV ở mỗi tầng:** Smart TV có trình duyệt, hoặc laptop cắm vào TV bằng dây HDMI.
- Tất cả máy phải dùng **chung mạng** của nhà thờ.

## Cài đặt (chỉ làm 1 lần)

**Máy tính phòng chính**
1. Trên trang GitHub này, mở thư mục `scripts`, bấm vào file **`Cai-dat.cmd`**, rồi bấm nút tải về (Download raw file).
2. Bấm đúp file vừa tải. Windows hỏi quyền thì bấm **Yes**.
3. Làm theo chữ hiện trên màn hình. Xong sẽ có 2 biểu tượng ngoài Desktop: **PHÁT SÓNG GIÁNG SINH** và **CẬP NHẬT PHẦN MỀM**.

**Laptop xem ở các tầng**
1. Tải file **`Cai-dat-may-xem.cmd`** trong thư mục `scripts`, bấm đúp.
2. Nhập địa chỉ IP của máy chính và chọn tầng. Xong sẽ có biểu tượng **XEM LIVE**.

**Smart TV**
- Mở trình duyệt trên TV, vào link xem live (lấy trên trang điều khiển ở máy chính), chọn tầng, rồi lưu dấu trang.

## Sử dụng

1. **Máy chính làm trước:** bấm đúp **PHÁT SÓNG GIÁNG SINH**, đợi trang điều khiển mở ra, rồi bấm **BẮT ĐẦU PHÁT**.
2. **Các tầng:** laptop bấm đúp **XEM LIVE**. Smart TV thì mở dấu trang rồi bấm OK trên remote.
3. **Kết thúc:** bấm **DỪNG PHÁT**, sau đó bấm **Tắt hệ thống live**.

Hướng dẫn đầy đủ, có bảng xử lý sự cố: [docs/HUONG-DAN-SU-DUNG.md](docs/HUONG-DAN-SU-DUNG.md).

**Mã PIN** để điều khiển từ điện thoại: hỏi anh Daniel.

## Tài liệu

- [Hướng dẫn cài đặt](docs/HUONG-DAN-CAI-DAT.md): máy chính, laptop xem, Smart TV, chuẩn bị mạng.
- [Hướng dẫn sử dụng](docs/HUONG-DAN-SU-DUNG.md): các bước trong đêm lễ, cách xử lý khi có sự cố.
- [Hướng dẫn OBS](docs/OBS-HUONG-DAN.md): cho người kỹ thuật dựng cảnh, lời bài hát.
- [Kế hoạch triển khai](docs/KE-HOACH-TRIEN-KHAI.md): dành cho người phát triển.

## Cập nhật phần mềm

Khi được báo có bản mới: bấm đúp **CẬP NHẬT PHẦN MỀM** trên máy chính. Không cập nhật được khi đang phát sóng. Phần mềm không bao giờ tự cập nhật.
