# Nhật ký tiến độ (progress log)

Entry mới nhất ở trên cùng. `/start-session` đọc entry đầu tiên; `/end-session` chèn entry mới ngay dưới dòng đánh dấu. Giữ tối đa 3 entry (git vẫn giữ lịch sử).

<!-- /end-session chèn entry mới ngay bên dưới dòng này -->

### 2026-12-15 (tối) — Xong T0 + T1, chờ Daniel duyệt UI

**Đã hoàn thành:**
- T0: scaffold Vite 8 + React 19 + TS 6 + Tailwind 4 + shadcn (new-york/zinc, CLI chạy được với thư mục `web/`; component dùng gói `cn` chính thức của shadcn). `shared/protocol.ts` (zod) + `shared/tvList.ts`.
- T1: 3 trang chạy bằng dữ liệu giả: `/` (chọn tầng, Bấm để xem, đang phát, chữ chạy, màn chờ, không hỗ trợ), `/dieu-khien` (link + sao chép, BẮT ĐẦU/DỪNG PHÁT, Xem live, Đang chiếu, Thiết bị xem live, Chữ chạy, FB/YT + Internet, Chi tiết kỹ thuật, PIN, bị khoá, tắt hệ thống), `/kiem-tra`.
- `npm run build`, `npm run lint` (0 lỗi), `npm test` (15 test) đều pass. Chụp ảnh Playwright: không lỗi console.

**Trạng thái hiện tại từng phần:**
- `usePlayer` đã có máy trạng thái + thử lại theo nhịp; driver thật (WHEP/HLS) cắm vào ở T4 (`web/src/lib/player/`). `realServices.ts` đang là stub báo "Chưa nối server".
- Chưa push: đang chờ Daniel tạo repo công khai trống `livestream-giang-sinh`.

**Bước tiếp theo (session sau nên làm gì):**
- Sửa UI theo góp ý của Daniel (nếu có), rồi merge `dev` → `main` khi anh duyệt.
- T3 server khung + T4 player thật (cần ffmpeg để chạy `test-stream.ps1`; máy dev chưa có ffmpeg/OBS).

**Quyết định quan trọng & lý do:**
- Tình huống giả lập qua URL (`?pin=1`, `?obs=off`, `?internet=down`, `?empty=1`, `?fb=none`) để duyệt mọi trạng thái mà không cần server (ghi ở `mock-strategy.md`).
- Message WS: `ticker:show {ticker}`, `dashboard {dashboard}`, `control:revoked` có thêm lý do `shutdown`; `PlayerState` có `unsupported` (đã sửa `ws-protocol.md` theo `protocol.ts`).

### 2026-12-15 — Chốt plan, bắt đầu T0 (file .md + khung) và T1 (UI dữ liệu giả)

**Đã hoàn thành:**
- Chốt kiến trúc qua nhiều vòng hỏi đáp với Daniel. Luồng: OBS → WHIP → MediaMTX → trình duyệt qua LAN. Trang điều khiển điều khiển OBS qua OBS WebSocket.
- Plan đã duyệt, chép vào `docs/KE-HOACH-TRIEN-KHAI.md`.
- Tạo bộ `.claude/` (rules, commands, agents), `CLAUDE.md`, `README.md`, `.env.example`, khung 3 tài liệu hướng dẫn.
- `git init` (nhánh `main`).

**Trạng thái hiện tại từng phần:**
- T0: đang làm. File `.md` đã có; còn scaffold `package.json`/Vite/Tailwind/shadcn và push GitHub. Repo **công khai** `livestream-giang-sinh` do Daniel tạo trống trên github.com, Claude chưa có link.
- T1 (UI dữ liệu giả): chưa bắt đầu.
- T2–T11: chưa bắt đầu.

**Bước tiếp theo (session sau nên làm gì):**
- Hoàn tất scaffold T0, kiểm `npm run build`.
- Xin Daniel link repo GitHub để `git remote add` + push `main` và `dev`.
- Làm T1: 3 trang (`/`, `/dieu-khien`, `/kiem-tra`) bằng dữ liệu giả, `qa-tester` chụp ảnh, push `dev`, rồi PushNotification và **dừng chờ Daniel duyệt UI**.
- Nhắc Daniel bật thông báo điện thoại: `/config` (2 toggle push) và `/remote-control`.

**Quyết định quan trọng & lý do:**
- Người vận hành không biết code: mọi thứ bấm trên 1 trang web, biểu tượng Desktop "PHÁT SÓNG GIÁNG SINH" và "CẬP NHẬT PHẦN MỀM", laptop xem có "XEM LIVE" (Edge kiosk tự phát có tiếng).
- Hệ thống chỉ chạy khi bấm PHÁT SÓNG, không chạy ngầm khi bật máy. Daniel lo máy nhà thờ chậm.
- PIN mặc định (hỏi anh Daniel) ghi cứng dạng hash SHA-256 (Daniel quyết; repo công khai nên hash chỉ che mắt). `.env` ghi đè được. Đổi PIN trên web làm sau. Không ghi PIN thật dạng chữ ở bất kỳ file nào trong repo.
- Repo GitHub công khai. Máy nhà thờ chỉ lấy `main`, không tự cập nhật.
- Lời bài hát làm trong OBS. Chữ chạy chỉ trên TV nội bộ, ở mép trên để không đè lời.
- Không cloud (không Supabase/Vercel); chỉ LAN lúc chạy.
