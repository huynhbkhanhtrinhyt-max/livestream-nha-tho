# Quy ước code

## Chung
- **TypeScript strict** cho cả `web/`, `server/`, `shared/`. Không `any` (dùng `unknown` rồi thu hẹp kiểu bằng zod).
- **async/await**, không chuỗi `.then()`. **`const`/`let`**, không `var`.
- Không để code chết bị comment. Xoá luôn (git còn giữ).
- Mỗi file ≤ 200 dòng (trừ `web/src/components/ui/` do shadcn sinh). Dài hơn thì tách.
- Đặt tên: component `PascalCase.tsx` (`TickerOverlay.tsx`); hook/lib/service `camelCase.ts` (`usePlayer.ts`, `whepClient.ts`); hằng số `UPPER_SNAKE_CASE`.
- Chuỗi hiển thị cho người dùng: tiếng Việt có dấu, viết đời thường (xem `design-system.md`). Log trên server: tiếng Việt ngắn gọn.

## Web (`web/`, React + Vite)
- Chỉ dùng **function component** + hooks. Không dùng class component.
- **Tailwind CSS v4** (`@tailwindcss/vite`, `@import "tailwindcss";` trong `web/src/index.css`) + **shadcn/ui** (`components.json`: style `new-york`, baseColor `zinc`).
- Alias **`@/` → `web/src/`** (khai báo trong `tsconfig` và `web/vite.config.ts`). Import nội bộ dùng `@/…`, không dùng `../../..`.
- Thêm component shadcn: `npx shadcn@latest add <tên>`. Không sửa tay file trong `components/ui/` trừ khi cần thiết, và phải ghi lý do trong commit.
- Định tuyến: `App.tsx` switch theo `location.pathname` (`/`, `/dieu-khien`, `/kiem-tra`, `/loi-bai-hat`, `/camera/<mã>`, `/xem-camera/<đường>`, `/xem/<mã>`, `/nen-may-chieu`). Không thêm react-router khi chưa có lý do.
- Gọi dữ liệu **chỉ qua `@/services/serviceFactory`** (xem `mock-strategy.md`). Component không gọi `fetch`/`WebSocket` trực tiếp.
- Hằng số cấu hình (cổng, path, `TICKER_POSITION`, `TICKER_SCREEN_CROSS_SECONDS`) đặt trong `web/src/config.ts`.

## Server (`server/`, Node + Express + ws)
- Chạy TypeScript trực tiếp bằng **`tsx`** (không build server).
- Luồng: **`routes/` → `controllers/` → `services/`**. Không có `db/`: trạng thái nằm trong bộ nhớ, file JSON chỉ dùng cho `data/`.
  - **Route:** khai báo path + **validate bằng zod** (body/params), rồi gọi controller.
  - **Controller:** chuyển request sang service, chọn mã HTTP. Không chứa logic nghiệp vụ.
  - **Service:** logic thuần, dễ test. Tiến trình con (ffmpeg, OBS) cũng chỉ nằm ở service.
- Cấu hình đọc từ `.env` qua `server/src/env.ts` (`process.loadEnvFile` + zod). **Bí mật chỉ ở `.env`.** Riêng hash PIN mặc định nằm ở `config.ts` (xem `mandatory-rules.md` mục 4).
- Thêm biến môi trường mới thì **luôn cập nhật `.env.example`**.
- REST đúng ngữ nghĩa: GET đọc, POST hành động/tạo, DELETE gỡ. Mã lỗi theo `ws-protocol.md`.

## Shared (`shared/protocol.ts`)
Mọi kiểu dữ liệu đi qua mạng (WS + REST) khai báo **một lần** ở đây bằng zod, rồi `z.infer` ra type. Server và web cùng import. Không định nghĩa lại kiểu trùng lặp.

## Test (Vitest)
- File test **đặt cạnh file nguồn**: `controlLock.ts` ↔ `controlLock.test.ts`.
- Ưu tiên test logic thuần: `detectDevice`, `controlLock`, `tickerService`, `restreamService` (mock `spawn`), `obsService` (client giả), `internetService` (fetch giả), schema trong `protocol`.
- Dùng fake timers cho logic theo thời gian (khoá 30s, ticker hết hạn, retry 3s).
- **Không viết PIN thật trong test.** Dùng PIN giả + hash của nó.
- Windows: chạy vitest từ `D:` viết HOA (xem gotcha trong `CLAUDE.md`).
