---
paths:
  - "web/src/components/control/*.tsx"
  - "web/src/components/control/{guide,settings}/**"
  - "shared/{obsState,power,settings}.ts"
  - "server/src/lib/findObs.ts"
  - "server/src/routes/powerRoutes.ts"
  - "scripts/do-suc-may.ps1"
  - "web/src/pages/ControlPage.tsx"
  - "web/src/hooks/{useAppWindow,useWindowClosing,useControlSession,useDashboard,useGoLive}.ts"
  - "web/src/lib/{appShortcuts,dashboardLink,withTimeout}*.ts"
  - "server/src/services/{controlLock,systemService,windowClose,goLive,obsService,obsGuard,obsCommands,obsStatus,powerWatch,powerDetail,settingsService,restreamService}*.ts"
  - "server/src/controllers/{actions,control}Controller*.ts"
  - "server/src/routes/controlPageRoute*.ts"
  - "server/src/ws/hub*.ts"
---
# Màn hình điều khiển: phát / dừng, tắt phần mềm, nhiều máy cùng lúc

Tách từ `CLAUDE.md` 26/12/2026. Đổi hành vi thì sửa luôn ở đây.

- **DỪNG PHÁT tắt luôn Facebook/YouTube** (Daniel chốt 24/12, `actionsController.stopStream`): để ffmpeg chờ thì lần phát sau, kể cả phát thử, tự lên mạng công khai. OBS rớt ngoài ý muốn thì vẫn tự nối lại.
- **Trạng thái không được nói dối** (24/12): OBS báo `outputActive: false` khi đang tự nối lại (`…_RECONNECTING`), `wireObsEvents` vẫn tính là đang phát; lệnh OBS quá 10 giây không trả lời thì báo lỗi (`callInTime`); trang điều khiển 7 giây không nhận số liệu thì hiện `LinkLostBanner` + khoá nút (`lib/dashboardLink.ts`). Gọi máy chủ hình (WHEP/WHIP) có hạn 15 giây (`lib/withTimeout.ts`).
- **4 tình trạng OBS** (Daniel chốt 1/1/2027): chưa cài (`obs.installed`, `lib/findObs.ts`) · đang tắt · sẵn sàng · **bị treo** (`obs.hung`, `obsGuard.ts`: lệnh nào quá 15 giây không có trả lời; hỏi thăm `GetStats` mỗi 3 giây nên không ai bấm gì cũng biết). Nối được không có nghĩa là OBS còn làm việc. Treo lúc chưa phát = `status: 'error'`, slide do phần mềm tự vẽ, nút [Mở lại OBS] (`POST /obs/restart`, không bao giờ tự làm). Treo lúc đang phát: chỉ cảnh báo. Mọi lệnh OBS phải qua `obs.request`, đừng gọi thẳng client. Thử: tạm ngưng tiến trình obs64 (`NtSuspendProcess`).
- **Sức máy chính** (Daniel chốt 1/1/2027, `PowerButton`): CPU + RAM đo nhẹ trong Node mỗi 5 giây (`powerWatch.ts`, đi theo `dashboard.power`); card + từng phần mềm chỉ đo khi bảng đang mở (`powerDetail.ts` bật `scripts/do-suc-may.ps1`, 12 giây không ai hỏi thì tắt). Đọc card bằng `PerformanceCounterCategory` (~50 ms), đừng dùng WMI (7 giây).
- **Hướng dẫn cho người mới** (Daniel chốt 23/12): `components/control/guide/` tối cả trang, chỉ sáng chỗ có `data-guide="…"`; tự hiện 1 lần mỗi máy (`STORAGE_KEYS.guideSeen`, không tự hiện khi đang phát), mở lại ở menu ☰. Đổi tên / bỏ nút trên trang điều khiển thì giữ `data-guide` và sửa `guideSteps.ts` cho khớp. Tab điện thoại do `ControlDashboard` giữ để hướng dẫn đổi được tab.
- **Tắt phần mềm = dừng phát** (Daniel chốt 24/12): nút Tắt hệ thống live lúc đang phát thì `systemService` tự dừng phát trước. Đang phát mà đóng cửa sổ phần mềm trên máy chính thì 10 giây sau tự dừng phát + tắt (`services/windowClose.ts`; web báo bằng `pagehide`, `hooks/useWindowClosing.ts`; máy chính tải lại `GET /dieu-khien` thì huỷ, `routes/controlPageRoute.ts`). Chỉ tính cửa sổ mở bằng biểu tượng (`display-mode: standalone`); Edge lỗi, máy ngủ, mất kết nối, F5, còn cửa sổ khác thì không tắt. Chưa phát mà đóng cửa sổ thì hệ thống vẫn chạy.
- **Cửa sổ điều khiển giống phần mềm** (Daniel chốt 24/12): `hooks/useAppWindow.ts` + `lib/appShortcuts.ts` chặn phím tắt trình duyệt (F12, Ctrl+F, Ctrl+W…), chuột phải ngoài ô nhập, Ctrl + lăn chuột, thả file vào cửa sổ. Giữ F5, copy và bôi đen chữ. `dev:web` vẫn mở được F12.
- **Nhiều máy điều khiển cùng lúc** (Daniel chốt 16/12): `controlLock` giữ nhiều phiên, máy khác máy chính cần PIN, máy chính "Cho thoát" được máy khác. Không còn "giành quyền". Phiên sống nhờ `pong` của WebSocket, không chỉ `setInterval` của trang: Edge ghìm đồng hồ cửa sổ bị khuất còn 1 lần/phút (24/12). Việc gì cần đều nhịp khi cửa sổ khuất thì để server lo.
