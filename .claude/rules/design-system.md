---
paths:
  - "web/src/**"
---
# Design system

Có **2 loại màn hình** với 2 phong cách khác nhau. Không trộn lẫn.

## A. Trang điều khiển `/dieu-khien` (phong cách shadcn dashboard)

Mẫu tham chiếu: https://ui.shadcn.com/examples/dashboard. Nền **sáng**, base color `zinc`, style `new-york`.

- **Component:** dùng shadcn trong `web/src/components/ui/` (Card, Button, Badge, Input, Textarea, Select, Table, Separator, AlertDialog, Collapsible, Tooltip, Label, ToggleGroup, Sonner). Icon `lucide-react`. Ghép class bằng `cn()` (`@/lib/utils`).
- **Bố cục** (Daniel duyệt 15/12: laptop 1366×768 phải thấy ngay trạng thái, khung Xem live, nút đổi cảnh, link và thiết bị đang xem, không cần cuộn):
  - Từ trên xuống: `SiteHeader` → `BroadcastHero` → lưới `lg:grid-cols-2`.
  - Hàng 1: trái `LivePreview` (trên desktop khung hình cao tối đa `36svh`) có `SceneButtons` ngay dưới hình, cùng 1 Card; phải `ShareLinkCard` (**1 link chung** cho mọi máy + link dự phòng) rồi `WatchingDevices` (mỗi thiết bị 1 dòng, nút [Kết nối lại] ở góc tiêu đề).
  - Hàng 2: `TickerCard` | `RestreamCard`.
  - Cuối trang: `TechDetails` (Collapsible, mặc định đóng).
  - Điện thoại (< `lg`) chỉ **1 cột** theo đúng thứ tự trên.
- **Nút:**
  - Hành động chính (BẮT ĐẦU PHÁT / DỪNG PHÁT): `size="lg"`, cao ≥ 56px, chữ in hoa đậm, chiếm cả chiều ngang thẻ trên điện thoại.
  - Nút khác cao ≥ 40px.
- **Màu trạng thái** (luôn kèm chữ, không chỉ dùng màu):
  - Đang phát / LIVE: đỏ `red-600`, chấm tròn nhấp nháy nhẹ.
  - Tốt / đang xem: xanh lá `green-600`.
  - Đang kết nối / Chậm / Đang thử lại: hổ phách `amber-500`.
  - Chưa phát / Tắt / Mất: xám `zinc-400`. Lỗi cần xử lý thì đỏ `red-600` kèm câu hướng dẫn.
- **Xác nhận:** Dừng phát, Dừng FB/YT, Tắt hệ thống, Kết nối lại các thiết bị đều dùng `AlertDialog`. Nút xác nhận ghi rõ việc sẽ làm ("Dừng phát"), không ghi "OK".
- **Phản hồi:** mỗi thao tác xong hiện toast `sonner` ngắn ("Đã sao chép", "Đã bắt đầu phát").
- **Chữ:** đời thường, xem mục 8 của `mandatory-rules.md`. Ví dụ đúng: "Đang phát sóng 00:42:10", "Chất lượng: Tốt", "Thiết bị xem live (4)", "Chưa có thiết bị nào đang xem", "Internet: Tốt / Chậm / Mất", "Chưa có stream key (nhờ anh Daniel thêm)".

## B. Màn hình TV `/` và `/kiem-tra` (dùng được bằng remote)

- **Nền tối** (`zinc-950` / `#0b0f14`), chữ trắng. Chữ thân ≥ 24px, tiêu đề ≥ 40px. Nút ≥ 64px chiều cao, rộng, cách nhau ≥ 16px.
- **Điều khiển bằng remote TV:**
  - Mọi phần tử bấm được phải là `button`/`a` focus được, có thuộc tính `data-nav`.
  - Phím ↑↓ (và ←→ nếu lưới) chuyển focus giữa các `[data-nav]`; Enter/OK kích hoạt.
  - Nút chính có `autoFocus`.
  - Focus phải **rất rõ**: `focus-visible:ring-4 ring-amber-400 ring-offset-2 ring-offset-zinc-950`.
- **Không** dùng hover để lộ chức năng (TV không có chuột). Không cuộn trang. Con trỏ chuột ẩn sau 3 giây không động.
- **Bảng màu Giáng sinh:** đỏ `#c62828`, xanh lá `#2e7d32`, vàng `#f9a825` (điểm nhấn, viền focus). Dùng tiết chế, video là trung tâm.
- **Font:** Be Vietnam Pro (`@fontsource/be-vietnam-pro`, import trong `main.tsx`). Không dùng font từ internet.

### Thành phần màn hình TV
- `StartOverlay` (màn hình vào xem; Daniel chốt 15/12: **1 link chung cho mọi máy, không cài gì**): ô "Tên thiết bị này" (lưu `localStorage`, lần sau điền sẵn) + nút rất to "▶ XEM LIVE". Có tên sẵn thì focus vào nút (TV chỉ cần bấm OK), chưa có thì focus vào ô nhập. Lần bấm này mở toàn màn hình và cho phép phát có tiếng. Không có bước chọn tầng.
- `VideoStage`: `<video playsInline>` toàn màn hình, `object-contain`, nền đen.
- `TickerOverlay` (**chữ chạy**):
  - Vị trí theo `TICKER_POSITION` trong `web/src/config.ts`, mặc định `'top'` (5% từ mép trên), để không đè lời bài hát từ OBS ở mép dưới.
  - **Không có thanh nền full-width.** Chỉ một khối `inline-block` ôm sát chữ: `bg-black/40 rounded-full px-6 py-2`, chữ trắng đậm `font-size: clamp(28px, 3.2vw, 56px)`, `text-shadow: 0 2px 6px rgba(0,0,0,.9)`.
  - Chạy phải → trái bằng Web Animations API: `el.animate([{transform:'translateX(<vw>px)'},{transform:'translateX(-<chiều rộng chữ>px)'}], {duration: (vw + w) / TICKER_SPEED * 1000, iterations: repeat, easing: 'linear'})`.
  - Chạy hết (`onfinish`) hoặc nhận `ticker:hide` thì **gỡ khỏi DOM**, không để lại gì trên màn hình.
- `LiveBadge`: "● LIVE · Tầng 2" nhỏ ở góc dưới trái, mờ dần sau 5 giây.
- `StandbyScreen` (khi chưa phát): gradient đỏ/xanh tối, tuyết rơi bằng CSS (nhẹ, ≤ 40 bông), `standbyText` to ở giữa, đồng hồ lớn bên dưới.
- `UnsupportedScreen`: "Thiết bị này không xem được, hãy dùng laptop + dây HDMI".
- `/kiem-tra`: danh sách kiểm tra chữ to, ✓ xanh / ✗ đỏ, nút thử phát, nút "Gửi kết quả về máy chính".

## Khung "Xem live" trên trang điều khiển
`LivePreview` dùng khung 16:9 nền đen bo góc trong một Card, đè `TickerOverlay` (cùng component với TV, bản thu nhỏ theo khung) để người vận hành thấy đúng như TV. Mặc định **tắt tiếng**; nút [Bật tiếng] kèm chú thích "đeo tai nghe để tránh vọng". Nút đổi cảnh (`SceneButtons`) nằm ngay dưới hình, trong cùng Card.
