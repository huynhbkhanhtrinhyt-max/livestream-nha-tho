# Kế hoạch triển khai: Hệ thống phát live nội bộ dịp Giáng sinh (LiveStream)

> Bản chép từ plan đã duyệt ngày 15/12/2026. Tick checklist khi xong mỗi task (`/end-session`). Repo công khai nên **PIN thật không ghi ở đây** (hỏi anh Daniel); riêng phần mock đã chỉnh theo `.claude/rules/mock-strategy.md`.

## Checklist tiến độ

- [ ] Bước 0: Thông báo về điện thoại (Daniel bật 2 toggle push trong `/config` + `/remote-control`; Claude gửi thử PushNotification) (đang chờ: 16/12 gửi thử vẫn chưa tới vì Remote Control chưa bật)
- [x] T0: File .md + khung project, đã push GitHub (`main` + `dev`)
- [x] T1: UI với dữ liệu giả (shadcn). 15/12 tối Daniel duyệt bố cục qua hộp câu hỏi (xem mục "Thay đổi so với plan ban đầu"). 16/12 thêm UI điện thoại (người vận hành + xem live) và trạng thái kết nối OBS; đã đưa lên `main`
- [ ] T2: Hạ tầng MediaMTX + ffmpeg + OBS + mạng (ở nhà thờ). **16/12 phần code xong:** MediaMTX v1.22.1 + `mediamtx/mediamtx.yml`, script tải MediaMTX / bật / tắt / mở tường lửa / phát thử. Đã chạy thử trên máy dev: player có sẵn của MediaMTX phát được hình + tiếng. **Còn phần anh làm ở nhà thờ:** mạng, cài OBS, thử từ laptop tầng khác (`docs/HUONG-DAN-CAI-DAT.md` mục 6)
- [x] T3: Server khung (16/12): `/api/status`, WebSocket máy xem + danh sách thiết bị theo từng kết nối, dashboard, đo MediaMTX mỗi 2 giây. Trang điều khiển nối thật sau T7 (đăng nhập/khoá)
- [x] T4: Player thật (WHEP + HLS) (16/12): thử trên máy dev bằng luồng mẫu: WebRTC + `?mode=hls` có hình + tiếng; tắt luồng → màn chờ < 1,5 s → bật lại tự phát. Điện thoại có số đo thật (hình, tiếng, mạng). **Còn:** anh thử với OBS + camera thật
- [x] T5: Điều khiển OBS (16/12, thử với OBS 33.0.3 thật của anh): đổi cảnh (cả tên tiếng Việt "Màn chờ"), DỪNG PHÁT 0,19 s → TV về màn chờ, BẮT ĐẦU PHÁT 0,27 s → máy chủ có hình sau ~2 s; thứ tự nút cảnh giống OBS
- [x] T6: Chữ chạy thật (16/12): hiện trên TV + khung Xem live, Ẩn → mất ngay, tự ẩn khi chạy đủ lần, TV vào giữa chừng chạy 1 lượt
- [x] T7: Đăng nhập + ~~khoá 1 máy~~ **nhiều máy cùng điều khiển** (đổi 16/12, xem "Thay đổi") + tắt hệ thống (16/12): máy chính vào thẳng; không token → 403; Tắt hệ thống tắt MediaMTX + server (kiểm bằng `tasklist`). Phần máy khác nhập PIN / bị chặn / giành quyền có test tự động; **còn** anh thử bằng điện thoại thật
- [ ] T8: Facebook/YouTube + báo Internet. **16/12 phần code xong:** Internet: Tốt/Chậm/Mất chạy thật; đẩy luồng thử với máy chủ RTMP giả trên máy: đang phát sau 5 s, tắt nguồn → đang thử lại mỗi 3 s → có hình lại tự chạy tiếp. Stream key giờ **dán trên web** (menu ☰ → Cài đặt). **Còn:** anh dán key YouTube để thử YouTube Studio thật
- [x] T9: /kiem-tra thật (16/12): thử phát bằng player thật, máy dev ra hình WebRTC 0,8 s, HLS 2 s; "Gửi kết quả" lưu `data/device-reports.json` + log 1 dòng. Chạy trên từng TV ở T11
- [ ] T10: Cài đặt 1 chạm + biểu tượng + tài liệu. **16/12 viết xong:** `Cai-dat.cmd` (tự tải `cai-dat.ps1` từ GitHub `main` khi tải riêng), `Bat-he-thong-live.cmd` (BẬT HỆ THỐNG LIVE), `Cap-nhat.cmd`, `uu-tien-4g.ps1`, `tao-bieu-tuong.ps1`; tài liệu cài đặt/sử dụng/OBS. Đã parse + thử từng phần an toàn. **Còn:** chạy trọn trên máy Windows sạch (cần merge `main` trước để `Cai-dat.cmd` tải được)
- [x] Thêm (16/12, ý anh Đăng): trình chiếu PowerPoint lên hình (Tắt · Chỉ lời · Slide góc · Cả slide), thử thật với PowerPoint + OBS của anh
- [x] Thêm (16/12): nhiều máy cùng điều khiển, Cài đặt trên web (stream key, chữ màn chờ, mật khẩu OBS), câu chữ chạy có sẵn tự thêm/xoá
- [ ] T11: Kiểm thử tổng + chạy thử thật (20/12 Chúa nhật, 23/12 tổng duyệt, 24/12 đêm Giáng sinh)
- [ ] T12: Thiết bị trình chiếu: nhiều máy + FreeShow (18/12). Code xong. **Còn:** thử thật FreeShow chiếu bài hát, 2 laptop cùng lúc
- [ ] T13: Phòng phát, tab trong `/dieu-khien` (18/12). Code xong. **Còn:** thử với OBS thật của nhà thờ
- [ ] T14: Điện thoại làm camera, link https cổng 8443 (18/12). Code xong. **Còn:** thử điện thoại thật (Android + iPhone); máy nhà thờ chạy lại `open-firewall` sau khi cập nhật
- [ ] T15: Báo mất kết nối / kết nối kém + link camera 6 ký tự (18/12). Code xong. **Còn:** thử thật (Current output trong FreeShow, điện thoại tắt wifi giữa chừng, rút dây soundcard)
- [x] T16: Sửa trình chiếu + mã QR link xem live (19/12), đã thử với FreeShow thật
- [ ] T17: Cập nhật từ trang điều khiển + tự dọn tiến trình + hướng dẫn mới + 2 PDF (19/12). Code xong. **Còn:** trên máy nhà thờ bấm cập nhật trên web, bấm BẬT khi OBS đang mở; cài lại bằng `Cai-dat.cmd` trên máy sạch
- [ ] T18: Sửa lỗi buổi thử 19/12 tối: FreeShow dây/wifi, chữ chạy, thẻ Màn chờ (20/12). Code xong. **Còn:** thử lại ở nhà thờ
- [ ] T19: Sửa lỗi buổi thử sáng 20/12 + rà code âm thanh/trình chiếu/camera; lớp trình chiếu OBS tự thêm + giữ trên cùng (20/12). Đã thử trên laptop bản 473d1c0. **Còn:** thử ở nhà thờ
- [x] T20: ~~Ghi hình khi đang phát (20/12)~~ **Đã bỏ 21/12** (Daniel quyết, gỡ toàn bộ code)
- [ ] T21: Tối 21/12 trước tổng duyệt: TV đời cũ trắng màn hình (dựng cho Chrome 64+), nguồn trong cảnh, Chrome cho YouTube, slide qua HDMI + 3 cách Lời tự động, biểu tượng Live Nhà Thờ. Code xong, 370 test pass. **Còn:** thử trên TV LG thật, OBS thật (HDMI cần bộ chia + card thu), máy nhà thờ cập nhật bản mới
- [ ] T22: 22/12 (Daniel chốt qua hộp câu hỏi): Chrome cho live tự thêm nguồn (ẩn) vào cảnh đang phát · điện thoại làm camera = nguồn trong cảnh đang phát (không tạo cảnh riêng) · Nguồn trong cảnh ở tab Phòng phát · xem trước OBS khi chưa phát · màn chờ có khung xem thử + ảnh nền · bản nhẹ 480p cho điện thoại/mạng yếu · test lời tự động HDMI bằng ảnh slide mẫu. Code xong, đã thử với OBS 33 + MediaMTX thật trên máy dev. **Còn:** thử ở nhà thờ (mục T22 bên dưới)
- [x] T23: 22/12 chiều (Daniel chốt qua hộp câu hỏi): bỏ tab Phòng phát (nút loa = bàn âm thanh, Chuyển cảnh + Điện thoại làm camera về thẻ Xem live / tab Phát sóng) · sửa lỗi OBS không nhận hình điện thoại · tắt hệ thống = xoá hẳn điện thoại + gỡ nguồn điện thoại/Chrome trong OBS · lớp Lời bài hát / lớp HDMI bị xoá thì tự thêm lại · câu hướng dẫn HDMI rõ hơn. 487 test pass. **Còn:** thử với OBS thật (mục T23 bên dưới)
- [x] T24: 22/12 tối (Daniel chốt qua hộp câu hỏi): mờ dần cho cả đổi nguồn, mặc định, chuyển vào Cài đặt · hướng dẫn thẻ Thiết bị trình chiếu gom vào dấu ? (HDMI 4 bước, mạng 3 bước) · cảnh `_HDMI` tự thêm khi chọn Dây HDMI, tự gỡ khi chọn Mạng nội bộ. 495 test pass, mờ dần đã thử với OBS 33 thật (cảnh tạm). **Còn:** thử trên hệ thống live sau khi bật lại: đổi nguồn thật, chuyển Dây HDMI ↔ Mạng nội bộ
- [x] T25: 22/12 tối (Daniel chốt qua hộp câu hỏi): hộp **Sửa màn chờ**: nền ảnh/video (máy chính tự chuyển cho TV cũ, có nút tiếng), đổi logo, sửa/ẩn từng dòng chữ, cỡ chữ, đếm ngược, tuyết · điện thoại cầm dọc theo nền và chữ mới. 519 test pass, đã thử chuyển video với FFmpeg thật. **Còn:** thử trên TV thật (video có tiếng, video iPhone thật)
- [ ] T26: 22/12 tối (Daniel chốt qua hộp câu hỏi): đóng Chrome cho live thì tự gỡ nguồn khỏi OBS, đang chiếu thì chiếu lại nguồn trước. Code xong. **Còn:** thử với OBS thật, dựng lại PDF hướng dẫn sử dụng
- [ ] T27: 23/12 tối (Daniel chốt qua hộp câu hỏi, sau buổi thử ở nhà thờ 22/12): TV LG có tiếng không hình → tự đổi cách phát · báo hình giật do máy chính + nút giảm camera · bỏ Lọc chữ trắng (lộ nền), đọc chữ trên nền video đúng ~99% · FreeShow qua mạng hết trễ dồn (hỏi câu nhẹ thay vì kéo ảnh nền mỗi giây) · hiện dải tên mục chương trình. **Còn:** thử TV LG thật, thử ở nhà thờ
- [ ] T28: 23/12 khuya (Daniel chốt qua hộp câu hỏi): cửa sổ chờ có logo + từng bước thay cửa sổ cmd khi mở / cập nhật / cài, báo khi thiếu Git/Node.js/OBS kèm nút cài · xem trước OBS ~8 hình/giây ở máy chính · hướng dẫn 7 bước cho người mới (mở lại ở menu ☰) · điện thoại làm camera: độ nét tới 4K, zoom xa nhất/gần nhất, chọn ống kính · toast mới. Đã thử ở `C:\LiveStream` trên máy dev: cài lần đầu, mở, mở lúc đang phát, cập nhật từ bản hiện hành và từ bản mới. OBS bị tắt ngang không còn đứng chờ hộp Safe Mode. Đã lên `main`. **Còn:** thử trên máy nhà thờ, điện thoại thật (Android + iPhone), nút CÀI TỰ ĐỘNG trên máy thiếu phần mềm thật
- [ ] T29: 24/12 (Daniel chốt qua hộp câu hỏi): khung Xem live lấy hình thẳng từ OBS, 30 hình/giây, trễ ~0,1 giây cả lúc chưa phát lẫn đang phát (máy chính) · bấm biểu tượng khi đang mở sẵn thì đưa cửa sổ lên, hỏng mới khởi động lại · tắt phần mềm (nút Tắt hệ thống live, hoặc bấm X lúc đang phát) thì tự dừng phát · điện thoại làm camera chọn 30/60 hình/giây · chữ "web" / "trang điều khiển" đổi thành "màn hình điều khiển". Đã thử thật ở `C:\LiveStream` trên máy dev, đã lên `main`. **Còn:** thử trên máy nhà thờ, điện thoại thật quay 60 hình/giây
- [ ] T30: 24/12 sáng (Daniel chốt qua hộp câu hỏi): test diện rộng, sửa TV đời cũ đen hình mà có tiếng · màn hình điều khiển báo khi máy chính im, OBS treo, OBS tự nối lại · DỪNG PHÁT tắt luôn Facebook/YouTube · FreeShow wifi chớp không mất lời · 5 chỗ giao diện (QR đè link, nút phát ghim trên thanh tab điện thoại…). 650 test pass. **Còn:** thử TV LG thật ở nhà thờ chiều 24/12
- [ ] T31: 24/12 sáng (Daniel báo lỗi lúc đang phát): thu nhỏ / che cửa sổ phần mềm hơn 1 phút không còn bị "Phiên điều khiển đã hết hạn"; mất kết nối lâu thì tự vào lại · hướng dẫn xử lý camera USB bị sọc hồng (dây USB chập chờn). **Còn:** đổi dây / cổng camera rồi phát thử
- [x] T32: 24/12 sáng (Daniel yêu cầu): cửa sổ chờ lúc mở phần mềm không còn chữ nghe như đang quét máy cá nhân ("Dọn phần mềm cũ" → "Chuẩn bị khởi động"), sửa cả hướng dẫn + PDF
- [ ] T33: 24/12 sáng (Daniel chốt qua hộp câu hỏi): xoay hình từng nguồn (⟳ thêm 90° hoặc gõ số độ) · nút nguồn hiện điện thoại đang quay mức nào, người vận hành giảm độ nét, điện thoại báo người quay + khoá mức cao · báo "Lời bài hát đang về chậm" kèm lý do + nút sửa dưới khung Xem live. **Còn:** thử xoay camera USB trên OBS thật
- [ ] T34: 24/12 sáng (Daniel chốt qua hộp câu hỏi): file gửi lời PowerPoint mở cửa sổ có logo thay cửa sổ đen, chỉ báo đã nối + người vận hành đang lấy lời hay slide. **Còn:** thử với PowerPoint thật trên laptop
- [ ] T35: 24/12 trưa (Daniel chốt qua hộp câu hỏi): **đợt 1** cửa sổ điều khiển giống phần mềm (chặn F12, Ctrl+F, Ctrl+W, chuột phải, thả file…) + theo dõi từ xa tạm thời cho 24–25/12 (nhật ký mã hoá gửi về máy Daniel, gỡ sau lễ). Code xong. **Đợt 2:** link xem từ xa tối đa 5 người trong thẻ FB/YT, vào phải được duyệt hoặc có mật khẩu, cho thoát được. Code xong, đã thử thật qua internet. **Còn:** thử điện thoại thật, 5 người cùng lúc
- [ ] T36: (Daniel yêu cầu 24/12) giảm độ trễ link xem từ xa: **đợt 1 xong tối 24/12** (1080p 5,3 → 3,9 giây, 480p còn 2,4 giây, đo ở máy chính) · **đợt 2** chỉ làm nếu vẫn chậm: gửi hình liên tục qua WebSocket. Chi tiết ở mục T36.
- [ ] T37: 24/12 khuya (Daniel báo sau lễ, chốt qua hộp câu hỏi): lớp trình chiếu luôn vừa khung OBS + khoá · cửa sổ nhỏ sát 4 góc · bỏ đọc chữ trên hình, bỏ nút Ẩn slide này · note FreeShow / PowerPoint + đổi tên file thành `live-powerpoint.cmd` · xem từ xa 50 người, 1080p, bật/tắt duyệt · TV đứng hình tự nối lại (C1–C3). Code xong. **Còn:** thử OBS thật, TV TCL thật, đo mạng tải lên của nhà thờ
- [ ] T38: 25/12 (Daniel chốt qua hộp câu hỏi): 1 máy vừa chiếu slide vừa phát live, nút **Máy này** + chuyển slide từ màn hình điều khiển / điện thoại. Code xong, đã thử với PowerPoint + OBS. **Còn:** FreeShow thật, máy chiếu thật
- [ ] T39: 25/12 (Daniel chốt qua hộp câu hỏi): phóng to hình xem live thả tay vẫn giữ · zoom gần / xa từng nguồn · giao diện tối · TV trễ dồn tự về hiện tại + nút cho từng máy. Code xong. **Còn:** điện thoại thật, TV LG thật
- [ ] T50: 29/12 (Daniel chốt qua hộp câu hỏi): nút loa + thanh tua trên hàng nguồn · công tắc không tự mở OBS + xem trước không cần OBS · tắt slide thì máy chiếu hiện ảnh / video · bố cục hết trống bên phải. Code xong, đã thử với PowerPoint + OBS + 2 màn hình thật. **Còn:** FreeShow, điện thoại thật; làm lại ảnh trong hướng dẫn

## Thay đổi so với plan ban đầu

- **16/12 (sáng, lần 2), Daniel chốt qua hộp câu hỏi:**
  - **Nhiều máy cùng điều khiển** (máy chính + điện thoại song song), không giới hạn số máy, máy khác cần PIN. Bỏ "khoá 1 máy" và nút "Giành quyền". Menu ☰ liệt kê các máy đang điều khiển; máy chính có "Cho thoát" (có hỏi lại). API: bỏ `/control/takeover`, thêm `/control/sessions/:id/kick`; `control:revoked` lý do `kicked` thay `takeover`.
  - **Cài đặt trên web** (menu ☰ → Cài đặt, máy nào đang điều khiển cũng sửa được), lưu `data/settings.json`: stream key FB/YT (dán cả địa chỉ cũng tự tách; chỉ hiện 4 ký tự cuối), chữ màn chờ (TV thấy ngay), mật khẩu OBS (trống = server tự đọc trong cấu hình OBS). Thẻ FB/YT chưa có key thì có nút "Dán stream key". Bộ cài không hỏi stream key/giờ bắt đầu nữa.
  - **Câu chữ chạy có sẵn:** bỏ danh sách cố định 5 câu, mặc định 3 câu (giữ trật tự · bắt đầu sau 15 phút · tắt chuông điện thoại). Câu là nút bấm; "＋ Lưu thành câu có sẵn"; ✕ xoá có hỏi lại; tối đa 10 câu, lưu trên máy chính.
  - **Trình chiếu PowerPoint lên hình** (ý anh Đăng, thay cho "Lời bài hát = Text source trong OBS"): laptop trình chiếu chạy `Gui-loi-bai-hat.cmd` (tải từ `http://<IP>/gui-loi-bai-hat.cmd`, không cần dây HDMI/capture card) đọc chữ + chụp ảnh slide đang chiếu qua PowerPoint (COM), gửi qua wifi. Người vận hành chọn **Tắt · Chỉ lời · Slide góc · Cả slide**. Chỉ lời = dải mờ 2 dòng mép dưới (slide 4 dòng ghép thành 2); slide tựa đề hiện 2 dòng như lời; trang home (ảnh lớn phủ slide hoặc chữ kiểu "Chương trình… / Giảng luận… / Diễn giả…") ẩn. Vào hình qua 1 Browser Source `Lời bài hát (tự động)` trong mọi cảnh OBS (nút "Thêm vào OBS"), nên TV lẫn FB/YT đều thấy. Trễ ~0,8 s từ lúc chuyển slide. Tab điện thoại "Chữ chạy" đổi thành "Chữ" (Trình chiếu + Chữ chạy).
  - T10: biểu tượng BẬT HỆ THỐNG LIVE gọi `Bat-he-thong-live.cmd` (thay tên `Phat-song.cmd`); `.cmd` chỉ dùng chữ không dấu (cmd.exe đọc sai tiếng Việt khi file từ GitHub là LF); bộ cài tạo biểu tượng ở Desktop chung (Public).
  - File: `shared/settings.ts`, `shared/lyrics.ts` (protocol.ts xuất lại); `server/src/liveServices.ts` tách khỏi `liveServer.ts`.

- **16/12 (sáng), khi làm T4–T8:**
  - Player nằm ở `web/src/lib/player/` (`whepClient`, `whepDriver`, `hlsDriver`, `playback`, `whepStats`, `audioMeter`), không phải `lib/whepClient.ts` + `lib/hlsPlayer.ts`. HLS dùng **hls.js bản nhẹ** (`hls.js/light`, 362 KB thay vì 578 KB), chỉ tải khi cần.
  - Mức tiếng của "Kiểm tra nhanh" đo bằng Web Audio: số đo `audioLevel` của WebRTC luôn = 0 khi điện thoại đang tắt tiếng.
  - Thêm `GET /api/control/session` (vào lại phiên khi tải lại trang). Cùng địa chỉ IP đăng nhập lại (tải lại trang, mở tab mới) thì **thay phiên cũ**, không bị báo "máy khác đang giữ".
  - Bấm BẮT ĐẦU PHÁT chờ OBS báo đã phát (tối đa 10 s); OBS dừng ngay (sai mục Stream) thì trang báo "OBS không phát được…".
  - Lỗi FB/YT trong "Chi tiết kỹ thuật" chỉ giữ dòng cuối của ffmpeg (đã che stream key); log server giữ 5 dòng.

- **15/12 (tối), Daniel chốt:**
  - Máy xem live (TV, laptop, điện thoại) **không cài gì**: mở 1 link chung → nhập tên thiết bị → bấm **XEM LIVE**. Bỏ `Cai-dat-may-xem.cmd`, `xem-live.ps1`, Edge kiosk, bước chọn tầng (`FloorPicker`), `?tv=`, `?auto=1`.
  - Hệ quả: mỗi lần mở trang phải bấm XEM LIVE 1 lần (trình duyệt chặn tự phát có tiếng); máy chính phải bật hệ thống trước, TV mở trước thì bấm F5.
  - Trang người vận hành: bố cục mới để laptop thấy ngay phần quan trọng (`.claude/rules/design-system.md` mục A). Chỉ **1 link chung**, không có link riêng từng tầng.
- **16/12 (rạng sáng), Daniel chốt:**
  - Chữ "Live Giáng sinh" đổi thành **"Live Trực Tuyến"** (tiêu đề trang, thanh trên cùng, màn nhập tên). Tên biểu tượng **PHÁT SÓNG GIÁNG SINH** và chữ "Mừng Chúa Giáng Sinh" trên màn chờ giữ nguyên.
  - Xoá `FloorPicker.tsx` và `TV_LIST`. Repo chỉ có 2 nhánh `main` + `dev`. Daniel cho đẩy code lên cả `main` lẫn `dev`.
  - **Người vận hành dùng điện thoại:** 4 tab dưới cùng (Phát sóng · Chữ chạy · FB/YT · Thiết bị) thay cho trang cuộn dài.
  - **Xem live trên điện thoại:** bố cục dọc + "Kiểm tra nhanh" (hình, vạch tiếng, mạng), mặc định tắt tiếng, xoay ngang thành toàn màn hình như TV.
  - **Trang điều khiển trên máy chính mở thành cửa sổ riêng như phần mềm:** Edge chế độ ứng dụng `msedge --app=http://localhost/dieu-khien`, không thanh địa chỉ, không tab. Người vận hành chỉ bấm đúp biểu tượng, không gõ URL (làm ở T10).
  - **Trạng thái kết nối OBS** trên giao diện: chưa mở / đang mở / lỗi kết nối (kèm lý do) / sẵn sàng. Báo "Máy chủ chưa nhận được hình" khi OBS phát quá 12 giây mà máy chủ chưa có hình. Báo "Máy chủ hình chưa chạy" khi MediaMTX tắt. Giao thức: `ObsState.connected` → `status` + `problem`; `StreamStats` thêm `mediamtxUp`.
  - MediaMTX: RTSP chỉ nghe ở `127.0.0.1:8554`, chỉ TCP, vì chỉ ffmpeg trên máy chính dùng (chi tiết ở `.claude/rules/streaming-pipeline.md`).
  - Tài liệu: thêm **cấu hình tối thiểu** máy chính / điện thoại / máy xem vào `docs/HUONG-DAN-SU-DUNG.md`; README có hướng dẫn cài đặt và sử dụng cụ thể.
- **16/12, Daniel chốt đổi tên** (hệ thống dùng cho nhiều chương trình, không chỉ Giáng sinh):
  - Tên phần mềm **"Live Nhà Thờ"** (thay "Live Trực Tuyến"): tên cửa sổ, đầu trang điều khiển, màn vào xem "Xem Live Nhà Thờ".
  - Biểu tượng Desktop máy chính **BẬT HỆ THỐNG LIVE** (thay PHÁT SÓNG GIÁNG SINH), đi cặp với nút "Tắt hệ thống live" trên trang.
  - Màn chờ trên TV: chữ to **"Chào mừng quý ông bà anh chị em"** (thay "Mừng Chúa Giáng Sinh"); dòng dưới vẫn là `STANDBY_TEXT`.
  - **Trang trí tự đổi theo mùa** (`web/src/lib/season.ts`): từ 1/12 tới hết 6/1 có tuyết rơi, ngôi sao, nền đỏ/xanh; ngày khác nền tối trơn + hình nhà thờ. Xem trước bằng `?season=christmas` hoặc `?season=normal`.
  - Các tên nằm ở `web/src/config.ts` (`APP_NAME`, `LAUNCHER_NAME`, `STANDBY_TITLE`, `CHRISTMAS_DECOR`).
  - **Repo GitHub đổi tên** thành `livestream-nha-tho` (Daniel đổi trên GitHub): https://github.com/huynhbkhanhtrinhyt-max/livestream-nha-tho. Link cũ `livestream-giang-sinh` vẫn tự chuyển sang link mới, với điều kiện không tạo repo mới trùng tên cũ.

---


## Context

Nhà thờ có 4 tầng + khu ngoài trời; tầng nào cũng có wifi và TV. Phòng nhóm chính có mixer, soundcard và camera USB. Mục tiêu: phát **hình + tiếng realtime** từ phòng chính tới TV các tầng qua **wifi nội bộ** (trễ < 1 giây, không phụ thuộc internet), đồng thời phát được lên Facebook/YouTube. **Người vận hành là thành viên nhà thờ không biết code**, nên mọi thao tác phải là bấm đúp biểu tượng hoặc bấm nút to trên 1 trang web. Code để công khai trên GitHub để máy nhà thờ tải về. Hạn chót: **đêm 24/12/2026** (hôm nay 15/12, còn ~9 ngày).

Thư mục dự án: `d:\CodeProject\LiveStream` (đang trống). Máy dev có git (tài khoản `huynhbkhanhtrinhyt-max`) và Node 24; chưa có `gh`, ffmpeg, OBS. Tham khảo `.claude/` của `D:\CodeProject\FiuSound` (rules, agents, `mock-strategy.md`) và `D:\CodeProject\acapella-tool-main` (rules có `paths:`, progress-log, start/end-session, nhánh main/dev).

## Thứ tự làm (anh yêu cầu)

0. **Thông báo về điện thoại** (ngay sau khi duyệt plan, xem mục riêng bên dưới).
1. **T0**: tạo các file `.md` + copy plan này vào `docs/KE-HOACH-TRIEN-KHAI.md` + dựng khung project + đẩy lên GitHub.
2. **T1**: code **toàn bộ UI với dữ liệu giả** (shadcn, theo mẫu https://ui.shadcn.com/examples/dashboard) → **dừng để anh duyệt**.
3. **T2–T11**: code logic thật. Hạ tầng T2 anh làm song song ở nhà thờ.

## Quyết định đã chốt

| Chủ đề | Chốt |
|---|---|
| Luồng tín hiệu | Mixer → soundcard + camera USB → **OBS** → WHIP → **MediaMTX** (cùng máy) → trình duyệt TV/laptop qua LAN |
| Vận hành | **Mọi thứ trên 1 trang web**: trang điều khiển bật/tắt phát sóng và chuyển camera trong OBS qua **OBS WebSocket** (có sẵn trong OBS ≥28). Người vận hành không cần đụng OBS |
| Khởi động | **Chỉ chạy khi cần**: không chạy ngầm khi bật máy. Bấm đúp **"BẬT HỆ THỐNG LIVE"** → khởi động MediaMTX + server + OBS + mở trang điều khiển (máy chính vào thẳng, không hỏi PIN). Xong lễ bấm **"Tắt hệ thống live"** trên trang (hoặc tắt máy) |
| Thiết bị xem | **Không cài gì**: TV/laptop/điện thoại mở **1 link chung** → nhập tên thiết bị (tự nhớ) → bấm **XEM LIVE** (lần bấm này cho phép phát có tiếng). Smart TV lưu dấu trang. Web tự chọn WebRTC, lỗi thì HLS |
| Giao diện | shadcn/ui. Trang điều khiển: **bản dễ dùng**, chữ đời thường, nút to, số kỹ thuật giấu trong "Chi tiết kỹ thuật". Trang TV nền tối |
| Trang điều khiển | Trạng thái + [BẮT ĐẦU PHÁT]/[DỪNG PHÁT] · **Xem live** (khung xem trước) + Đang chiếu (nút chọn camera) ngay dưới hình · **Link xem live (1 link chung) + [Sao chép]** · **Thiết bị xem live** (chỉ thiết bị đang xem) · Chữ chạy · Facebook/YouTube · Chi tiết kỹ thuật (thu gọn) |
| Màn hình TV | Video toàn màn hình, chữ chạy **đè lên hình** ở mép trên, không thanh nền, chạy hết số lần thì **tự biến mất** |
| Lời bài hát | ~~Text source trong OBS~~ → **lấy từ PowerPoint trên laptop trình chiếu** (16/12), vào hình qua Browser Source → hiện ở mọi nơi kể cả FB/YT. 18/12: **nhiều máy trình chiếu** (PowerPoint + FreeShow tự tìm qua cổng Stage 5511), chọn 1 máy lên hình, mỗi máy nhớ cách hiện; **Lời tự động** nhận tựa đề/lời bằng luật (không AI), dải đáy hết bề ngang. Chữ chạy **chỉ trên TV nội bộ** |
| FB/YouTube | Nút trên trang điều khiển; ffmpeg đẩy lại luồng đang phát |
| Code | **GitHub công khai**. Máy nhà thờ chỉ lấy nhánh `main` (bản ổn định), cập nhật bằng biểu tượng **"CẬP NHẬT PHẦN MỀM"** khi cần, **không tự cập nhật**. Dev trên nhánh `dev` |
| Lúc chạy | Không cloud: chạy hoàn toàn trong LAN. Internet chỉ cần khi cài/cập nhật và khi phát FB/YT |
| Mã PIN | **PIN mặc định (hỏi anh Daniel)**, ghi cứng trong code dưới dạng **hash SHA-256** (`93e2a45037eb149bd13e633f2cdd848b0caaa04a4f048df7c49de10fb41a3d16`); `.env` `CONTROL_PIN` (tuỳ chọn) ghi đè được. Tính năng đổi PIN trên web để sau, khi anh yêu cầu |
| Bảo mật | ~~Chỉ 1 máy giữ quyền điều khiển~~ Nhiều máy cùng điều khiển, máy khác máy chính cần PIN, máy chính "Cho thoát" được (16/12); chỉ máy chính phát được lên MediaMTX; `.env` (stream key, mật khẩu OBS) không lên GitHub; tài liệu công khai không ghi PIN ("hỏi anh Daniel") |
| Thông báo | Claude gửi thông báo về **app Claude trên điện thoại** khi xong việc hoặc cần anh xác nhận (Remote Control + push) |
| Mạng khi đông người | Thiết bị live được **giữ chỗ IP** + **ưu tiên băng thông**; giáo dân dùng **wifi khách** giới hạn tốc độ; máy chính (bắt buộc) và TV (nên) **cắm dây**; internet yếu thì **4G dự phòng** cho FB/YT; trang điều khiển báo "Internet: Tốt / Chậm / Mất" |

## Trả lời câu hỏi của anh

- **PIN mặc định:** ghi cứng trong code dạng hash SHA-256, chưa có chức năng đổi PIN (làm sau khi anh yêu cầu). Lưu ý thật: repo **công khai** mà PIN chỉ có 4 số, nên hash không giấu được PIN với người biết code (thử 10.000 số mất chưa tới 1 giây). Rủi ro thấp vì kẻ đó còn phải đang ở trong wifi nhà thờ. Nếu cần chắc hơn: ghi PIN khác vào `.env` trên máy nhà thờ, không cần sửa code.
- **1 máy điều khiển:** máy vào trước giữ khoá. Máy khác bị chặn, thấy *"Đang có <tên máy> điều khiển từ 18:30"*.
  - Khoá tự nhả sau 30 giây mất kết nối.
  - Chỉ máy chính có nút **"Giành quyền"**.
  - Máy chính vào thẳng không cần PIN.
- **Có làm máy nhà thờ chậm khi không phát không?** Không, vì giờ hệ thống **chỉ chạy khi bấm "BẬT HỆ THỐNG LIVE"**. Lúc không phát thì không có gì chạy ngầm. Khi đang chạy mà chưa ai xem, server Node + MediaMTX dùng khoảng 100 MB RAM và gần 0% CPU. WebSocket chỉ là một cổng chờ kết nối, nó chỉ làm việc khi có trang mở. OBS WebSocket nằm trong OBS, tắt OBS là tắt nó. Phần nặng thật lúc phát là OBS mã hoá video, việc này livestream kiểu nào cũng phải có.
- **Thông báo qua app Claude trên điện thoại:** được, nhưng dùng tính năng có sẵn của Claude Code chứ **không phải hook**. Hook không gửi được vào app Claude; hook chỉ gửi qua app khác như ntfy/Telegram, để làm phương án dự phòng. Cách cài ở mục "Thông báo về điện thoại".
- **Chặn máy khác phát sóng:** MediaMTX chỉ nhận luồng từ 127.0.0.1.
- **Nhận diện TV:** dùng User-Agent kết hợp thử năng lực thật. Trang `/kiem-tra` gửi kết quả từng TV về máy chính.
- **Mạng nhà thờ đông người, làm sao thiết bị live vẫn tự vào mạng và đủ internet?** Phải tách 2 chuyện:
  - **Xem nội bộ (TV các tầng) không cần internet.** Giáo dân dùng internet nhiều cũng không làm hỏng, trừ khi sóng wifi tầng đó bị nghẽn. Vì vậy TV/laptop nên **cắm dây** vào cổng LAN của router tầng đó; máy chính **bắt buộc** cắm dây.
  - **Luôn vào được mạng:** khi quá đông, router có thể hết địa chỉ IP để cấp, và máy mới kết nối sẽ bị từ chối. Cách xử lý: **giữ chỗ IP** (DHCP reservation) cho máy chính, TV/laptop xem, điện thoại người vận hành. Thiết bị đã lưu mật khẩu wifi sẽ tự kết nối như bình thường.
  - **Ưu tiên băng thông** (QoS) trên router cho máy chính và TV.
  - **Tách wifi:** giáo dân dùng **wifi khách** có giới hạn tốc độ mỗi máy và thời gian thuê IP ngắn (1 giờ). Thiết bị live dùng wifi chính có mật khẩu riêng.
  - **Facebook/YouTube cần upload ổn định ~5 Mbps.** Đo speedtest lúc đông người (Chúa nhật 20/12). Yếu thì dùng **4G dự phòng**: điện thoại phát hotspot hoặc cắm USB vào máy chính, script đặt Windows dùng 4G cho internet, còn TV vẫn đi qua dây LAN như cũ.
  - Mấy việc này làm trên router. Anh có quyền vào trang quản trị router thì chụp model router gửi tôi để hướng dẫn từng bước; không có quyền thì vẫn làm được: cắm dây + 4G dự phòng.

## Thông báo về điện thoại (bước 0)

- Anh làm 1 lần (~2 phút):
  1. Cài app Claude trên điện thoại, đăng nhập cùng tài khoản, cho phép thông báo.
  2. Trong ô chat Claude Code gõ `/config` → bật **"Push when actions required"** (câu hỏi/xin quyền) và **"Push when Claude decides"** (xong việc).
  3. Gõ `/remote-control` để nối phiên này với điện thoại. Từ đó anh trả lời câu hỏi ngay trên điện thoại được.
  4. Cần Claude Code bản ≥ 2.1.110.
- Claude: gọi `PushNotification` (1 dòng, < 200 ký tự) khi **xong một task** hoặc **cần anh xác nhận**. Ghi quy tắc này vào `CLAUDE.md` + `mandatory-rules.md` để các phiên sau (kể cả model thấp hơn) làm theo, và lưu vào memory.
- Thông báo bị bỏ qua khi anh đang nhìn terminal (tránh trùng). Có báo cáo lỗi push không tới máy trên Windows/iOS; nếu thử mà không nhận được thì dự phòng bằng hook `Stop` + `Notification` gửi qua app **ntfy** (dùng skill `update-config`, cần anh đồng ý vì gửi qua dịch vụ ngoài).

## Cách vận hành (cho người không biết code)

```
CÀI 1 LẦN (anh Daniel, ~30 phút)
  Máy chính: tải Cai-dat.cmd từ GitHub → bấm đúp → tự cài Git, Node, FFmpeg, OBS,
    tải code, hỏi stream key FB/YT (Enter để bỏ qua), mở firewall, bật OBS WebSocket,
    tạo biểu tượng Desktop. (PIN mặc định có sẵn, không cần nhập.)
    Dựng cảnh OBS 1 lần theo docs/OBS-HUONG-DAN.md (Màn chờ, Camera 1, Camera 2).
  Máy xem (TV, laptop, điện thoại): KHÔNG cài gì. Mở link xem live (sao chép từ
    trang điều khiển) → nhập tên thiết bị → XEM LIVE. Smart TV: lưu dấu trang.

ĐÊM GIÁNG SINH
  Máy chính (làm TRƯỚC): bật máy → bấm đúp "BẬT HỆ THỐNG LIVE"
    → trang điều khiển mở ra → bấm [BẮT ĐẦU PHÁT]
    → chuyển camera bằng nút [Camera 1] [Camera 2] [Màn chờ].
  Mỗi tầng: mở link (hoặc dấu trang) → bấm XEM LIVE (tên đã nhớ sẵn, TV bấm OK).
  Máy mới muốn xem: bấm [Sao chép] link trên trang điều khiển → gửi Zalo/nhắn tin
    → máy đó mở link, nhập tên, bấm XEM LIVE.
  Kết thúc: [DỪNG PHÁT] (có xác nhận) → [Tắt hệ thống live].
```

## Kiến trúc

```
[Mixer]→[Soundcard USB]─┐
[Camera USB 1..n]───────┼→ OBS Studio ◄── OBS WebSocket :4455 (start/stop, đổi cảnh) ──┐
                        │     │ WHIP http://127.0.0.1:8889/live/whip (H264 + Opus)       │
                        │     ▼                                                          │
                        │  MediaMTX                                                      │
                        │     ├─ "live"     → WebRTC/WHEP :8889 (<1s) ← TV/laptop + khung Xem live
                        │     ├─ runOnReady ffmpeg Opus→AAC → "live-aac" → HLS :8888 (~5s) ← TV không có WebRTC
                        │     └─ API :9997 (localhost)                                   │
                        └→ Node server :80 ──────────────────────────────────────────────┘
                              ├─ web React: / (TV) · /dieu-khien · /kiem-tra
                              ├─ WebSocket /ws: chữ chạy, thiết bị đang xem, trạng thái
                              └─ spawn ffmpeg: live-aac → Facebook (RTMPS) / YouTube (RTMP)
(Tất cả chỉ chạy sau khi bấm "BẬT HỆ THỐNG LIVE"; "Tắt hệ thống live" dừng hết.)
```

Dự phòng: (1) web của mình → (2) player có sẵn của MediaMTX `http://<IP>:8889/live` → (3) laptop + dây HDMI.

## Công nghệ

| Thứ | Dùng làm gì | Ghi chú |
|---|---|---|
| OBS Studio (mới nhất) | Trộn camera + tiếng + lời bài hát; phát WHIP; WebSocket server | Có sẵn WHIP và WebSocket |
| MediaMTX (Windows zip) | Nhận WHIP, phát WebRTC (WHEP) + HLS | 1 .exe + `mediamtx.yml` |
| FFmpeg (`scripts/tai-ffmpeg.ps1` tải bản GyanD từ GitHub; trước 16/12 là winget `Gyan.FFmpeg`) | Opus→AAC cho HLS; đẩy FB/YT | Nằm ở `ffmpeg\bin`, `common.ps1` thêm vào PATH |
| Node.js LTS + TypeScript (`tsx`) | Express + `ws` + `zod` + `obs-websocket-js` (v5) | Không cần build server |
| React + Vite + TS + Tailwind v4 + **shadcn/ui** (+ `lucide-react`, `sonner`) | 3 trang web | Đóng gói hết, không tải gì từ internet lúc chạy |
| `@fontsource/be-vietnam-pro`, `hls.js` | Font tiếng Việt; HLS fallback | |
| Vitest | Unit test logic thuần, để cạnh file nguồn | |
| Git + **GitHub công khai** | Phân phối code về máy nhà thờ | `main` ổn định, `dev` phát triển |
| PowerShell + `.cmd` | Cài 1 chạm, biểu tượng Desktop, bật/tắt hệ thống, cập nhật | `winget`, WScript.Shell |
| Claude Code Remote Control + app Claude | Thông báo về điện thoại khi xong việc/cần xác nhận | Bật trong `/config` |

## Bộ file `.md` (T0)

```
CLAUDE.md                       # gốc: tổng quan, lệnh, bảng cổng, kiến trúc, gotchas, git main/dev,
                                #  quy tắc PushNotification (xong task / cần xác nhận), link rules (≤150 dòng)
README.md                       # cho người nhà thờ: dự án là gì, tải Cai-dat.cmd ở đâu, link tài liệu
.env.example
.claude/
  settings.json                 # allow: npm run *, npx vitest *, npx shadcn@latest add *, git status/diff/log
  progress-log.md
  rules/
    mandatory-rules.md          # chỉ LAN lúc chạy; không đổi cổng; không xoá file; publish chỉ localhost; file ≤200 dòng;
                                #  repo CÔNG KHAI → không commit .env/stream key/mật khẩu, tài liệu không ghi PIN;
                                #  máy nhà thờ chỉ dùng main, merge main khi anh duyệt; UI viết cho người không biết code;
                                #  gửi PushNotification khi xong task hoặc cần anh xác nhận
    design-system.md            # (paths: web/src/**) shadcn cho /dieu-khien (chữ đời thường, nút to, kỹ thuật giấu đi);
                                #  UI TV cho / và /kiem-tra (chữ to, remote: focus/Enter, không hover, nền tối, trang trí theo mùa)
    mock-strategy.md            # (paths: web/src/services/**, web/src/mocks/**) 1 điểm switch, mock = cùng chữ ký với real
    streaming-pipeline.md       # (paths: mediamtx/**, web/src/lib/**, server/src/services/*stream*, *mediamtx*, *obs*)
    ws-protocol.md              # (paths: shared/**, server/src/ws/**, web/src/services/**)
    coding-conventions.md       # TS strict, React function, Tailwind + shadcn, routes→controllers→services, zod ở route
    windows-scripts.md          # (paths: scripts/**) PowerShell 5.1 tương thích, idempotent, tự xin quyền Admin, log ra logs/
  commands/
    start-session.md · end-session.md (hỏi trước khi commit/push) · kiem-tra-he-thong.md
  agents/
    code-reviewer.md · qa-tester.md (Playwright chụp 3 trang, đọc lỗi console)
docs/
  KE-HOACH-TRIEN-KHAI.md        # bản copy plan này, tick từng task
  HUONG-DAN-CAI-DAT.md          # cho anh Daniel: cài máy chính, laptop xem, Smart TV
  HUONG-DAN-SU-DUNG.md          # 1 trang in ra được cho người vận hành: các bước + bảng "Nếu… thì…"
  OBS-HUONG-DAN.md              # cho người kỹ thuật: dựng cảnh, lời bài hát, cài đặt phát
```

## Cấu trúc code

Một `package.json` ở gốc:

```
components.json                 # shadcn: new-york, zinc, css web/src/index.css, alias @/ → web/src
shared/protocol.ts              # zod schema + type mọi message WS + body REST
server/src/
  index.ts  env.ts  config.ts (DEFAULT_PIN_SHA256 = hash của PIN mặc định, cổng)
  routes/        controlRoutes obsRoutes tickerRoutes restreamRoutes tvRoutes deviceRoutes statusRoutes systemRoutes
  controllers/   (tương ứng; chỉ gọi service)
  services/      controlLock obsService tickerService restreamService mediamtxService presenceService deviceReportService systemService internetService
  middleware/    requireControl rateLimit isLocalRequest
  ws/hub.ts
web/
  index.html  vite.config.ts  .env.development (VITE_USE_MOCK=true)  .env.production (VITE_USE_MOCK=false)
  src/main.tsx App.tsx (switch pathname: / , /dieu-khien , /kiem-tra) config.ts index.css
  src/components/ui/            # shadcn sinh ra
  src/components/viewer/        StartOverlay VideoStage StandbyScreen UnsupportedScreen TickerOverlay LiveBadge MockStatePanel
  src/components/control/       SiteHeader ShareLinkCard BroadcastHero LivePreview SceneButtons WatchingDevices TickerCard RestreamCard TechDetails PinLogin LockedScreen
  src/components/devicecheck/   CheckList PlaybackTest
  src/pages/                    ViewerPage ControlPage DeviceCheckPage
  src/services/                 serviceFactory types mock*Service real*Service (viewer, control, device)
  src/mocks/                    dashboardMock tickerPresets
  src/lib/                      utils (cn) whepClient hlsPlayer detectDevice wsClient copyText
  src/hooks/                    usePlayer useViewerState useDashboard useControlSession
mediamtx/mediamtx.yml           # commit; .exe gitignore
scripts/
  Cai-dat.cmd  cai-dat.ps1                  # cài máy chính (tự xin Admin)
  Phat-song.cmd  phat-song.ps1              # biểu tượng BẬT HỆ THỐNG LIVE
  Cap-nhat.cmd  cap-nhat.ps1                # biểu tượng CẬP NHẬT PHẦN MỀM
  start-all.ps1  stop-all.ps1  open-firewall.ps1  test-stream.ps1  lib/common.ps1
  uu-tien-4g.ps1                            # (người kỹ thuật) bật/tắt: internet đi 4G, LAN vẫn đi dây
logs/  data/                    # gitignore
```

npm scripts: `dev:web` (`vite --host`), `dev:server` (`tsx watch server/src/index.ts`), `build` (`tsc -b && vite build`), `start` (`tsx server/src/index.ts`), `test` (`vitest run`), `lint`.

### Bảng cổng

| Cổng | Ai dùng | Mở firewall |
|---|---|---|
| 80/tcp | Node: web + API + `/ws` | Có |
| 8889/tcp · 8189/udp | MediaMTX WebRTC (WHIP/WHEP) · media ICE | Có |
| 8888/tcp | MediaMTX HLS | Có |
| 8443/tcp | Node https: điện thoại làm camera (T14, thêm 18/12) | Có |
| 8554/tcp | RTSP nội bộ cho ffmpeg | Không |
| 9997/tcp | MediaMTX API (`127.0.0.1`) | Không |
| 4455/tcp | OBS WebSocket (chỉ server Node trên cùng máy dùng) | Không |

### Giao thức (`shared/protocol.ts`, chi tiết ở rule `ws-protocol.md`)

WS `ws://<host>/ws?role=viewer` hoặc `?role=control&token=…`; `{type, ...}`, parse zod, bỏ qua message sai:

- Viewer→Server: `viewer:hello {tvId, tvName, device: DeviceInfo}` · `viewer:status {playback:'webrtc'|'hls'|'none', state:'idle'|'connecting'|'playing'|'offline'|'error'}`
- Control→Server: `control:ping {}` (mỗi 10s)
- Server→Viewer: `state {streamOnline, standbyText, ticker|null}` · `stream:status {online}` · `ticker:show Ticker` · `ticker:hide` · `player:restart`
- Server→Control: `dashboard {lanUrl, internet:'ok'|'slow'|'down'|'unknown', obs: ObsState, stream:{online, bitrateKbps, readers}, viewers: TvPresence[], restream:{facebook, youtube}: RestreamStatus, ticker|null}` (khi đổi + mỗi 2s) · `control:revoked {reason}`
- `ObsState = {connected, streaming, startedAt|null, scenes: string[], currentScene|null}` (ẩn cảnh tên bắt đầu bằng `_`) · `Ticker = {id, text(1..200), repeat(1..5), startedAt}` · `RestreamStatus = {configured, state:'stopped'|'starting'|'running'|'retrying'|'error', since|null, lastError|null}` · `DeviceInfo = {kind, label, webrtc, hlsNative, mse, ua(≤300), screen}` · `TvPresence = {tvId, tvName, device, playback, state, connectedAt}`

| REST | Quyền | Kết quả |
|---|---|---|
| `GET /api/status` | công khai | `{streamOnline, standbyText}` (laptop xem dùng để chờ máy chính sẵn sàng) |
| `POST /api/control/login {pin?, deviceName}` | công khai, 5 lần sai/phút/IP. **Máy chính không cần PIN** | 200 `{token, isMainPc}` · 401 · 409 `{holder, since, canTakeover}` · 429 |
| `POST /api/control/takeover {deviceName}` | chỉ máy chính | 200 `{token, isMainPc}` · 403 |
| `POST /api/control/logout` | Bearer | 204 |
| `POST /api/obs/stream/start\|stop` · `POST /api/obs/scene {sceneName}` · `POST /api/obs/launch` | Bearer | 200 `ObsState` · 503 OBS chưa kết nối |
| `POST /api/ticker {text, repeat}` · `DELETE /api/ticker` | Bearer | 200 / 204 |
| `POST /api/restream/:target/start\|stop` | Bearer | 200 `RestreamStatus` · 409 chưa phát · 400 chưa cấu hình |
| `POST /api/tvs/restart` | Bearer | 204, phát `player:restart` |
| `POST /api/system/shutdown` | Bearer + chỉ máy chính | 202 (dừng FB/YT → MediaMTX → server) · 409 nếu đang phát |
| `POST /api/devices/report` | công khai, giới hạn | 204, ghi `data/device-reports.json` |

### `.env.example`

```
PORT=80
CONTROL_PIN=                 # để trống = dùng PIN mặc định trong code; điền 4-8 chữ số để ghi đè
LAN_IP=                      # start-all.ps1 tự điền lúc chạy; dùng cho "Link xem live"
STANDBY_TEXT=Chương trình sẽ bắt đầu lúc 19:00
MEDIAMTX_API=http://127.0.0.1:9997
RESTREAM_SOURCE=rtsp://127.0.0.1:8554/live-aac
OBS_WS_URL=ws://127.0.0.1:4455
OBS_WS_PASSWORD=             # trình cài đặt tự sinh và ghi vào cấu hình OBS
OBS_PATH=C:\Program Files\obs-studio\bin\64bit\obs64.exe
FB_RTMP_URL=                 # rtmps://live-api-s.facebook.com:443/rtmp/<stream-key> (khoá luồng cố định)
YT_RTMP_URL=                 # rtmp://a.rtmp.youtube.com/live2/<stream-key>
```

## Các task

Quy tắc chung:
- Đọc `CLAUDE.md` + rule liên quan trước khi làm.
- Mỗi file ≤200 dòng; async/await; `const/let`; chữ trên UI viết cho người không biết code.
- Xong mỗi task: `npm run build` + `npm test` pass, ghi `progress-log`, tick `docs/KE-HOACH-TRIEN-KHAI.md`, commit + push nhánh `dev`. Merge `main` chỉ khi anh duyệt.
- Xong task hoặc cần anh xác nhận → **`PushNotification`**.

### T0. File .md + khung project + GitHub (15/12)
- `git init`, `.gitignore` (`node_modules`, `web/dist`, `.env`, `mediamtx/*.exe`, `mediamtx/*.zip`, `data/`, `logs/`).
- Viết đủ các file ở mục "Bộ file .md" với nội dung thật (rules lấy từ plan). Copy `code-reviewer.md`, `start-session.md`, `end-session.md` từ acapella, `mock-strategy.md` từ FiuSound rồi sửa lại. Copy plan vào `docs/KE-HOACH-TRIEN-KHAI.md`. `HUONG-DAN-*.md` chỉ tạo khung, viết đầy đủ ở T10.
- Scaffold: `package.json` (react, react-dom, hls.js, zod, express, ws, obs-websocket-js, lucide-react, sonner, clsx, tailwind-merge, class-variance-authority, @fontsource/be-vietnam-pro; dev: vite, @vitejs/plugin-react, typescript, tailwindcss, @tailwindcss/vite, tsx, vitest, @types/*, eslint). `tsconfig` alias `@/*` → `web/src/*`. `web/vite.config.ts`: root `web/`, outDir `web/dist`, proxy `/api` + `/ws` (ws:true) → `http://localhost:80`. `components.json` → `npx shadcn@latest add card button badge input textarea select table separator alert-dialog collapsible tooltip label sonner toggle-group`. CLI lỗi vì thư mục `web/` thì chép mã component từ docs shadcn.
- **GitHub:** anh tạo repo **công khai trống** (không tick README) tên `livestream-giang-sinh` (16/12 đổi thành `livestream-nha-tho`) ở github.com/new rồi gửi link. Claude kiểm tra không có bí mật (`git grep` stream key/mật khẩu; PIN chỉ có dạng hash) → `git remote add origin` → push `main` + `dev`.
- **Xong khi:** `npm run build` pass; repo trên GitHub có đủ file `.md`.

### T1. UI với dữ liệu giả (shadcn): DỪNG để anh duyệt (15–16/12)
**Lớp mock** (`mock-strategy.md`): `services/types.ts` có interface `ViewerService`, `ControlService` (login, takeover, logout, subscribeDashboard, startStream, stopStream, setScene, launchObs, showTicker, hideTicker, startRestream, stopRestream, restartTvs, shutdownSystem), `DeviceService`. `serviceFactory.ts`: `USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'`. Mock: trạng thái trong bộ nhớ, trễ 300ms, ID tĩnh.
- Máy chính (`localhost`) đăng nhập thẳng. Mock không chứa PIN thật (repo công khai): mọi PIN 4–8 số đều đúng, trừ `0000` (giả lập "đang có máy khác giữ") và `1111` (giả lập sai PIN).
- `lanUrl = 'http://192.168.1.10'`.
- Bắt đầu phát → OBS `streaming` → 1s sau stream online. Cảnh: `Màn chờ`, `Camera 1`, `Camera 2`.
- Dashboard 2s/lần, bitrate dao động 3,2–3,8 Mbps.
- Restream: `starting` → 2s → `running`.
- `mocks/dashboardMock.ts`: 4 thiết bị **đang xem** (Tầng 1 Samsung TV, Tầng 2 Laptop, Tầng 3 LG TV, Ngoài trời Android TV) + 1 thiết bị kết nối nhưng chưa xem (để kiểm tra lọc). `tickerPresets.ts`: 5 câu mẫu.

**Trang `/dieu-khien`** (nền sáng kiểu shadcn; desktop 2 cột, điện thoại 1 cột; bố cục Daniel duyệt 15/12 ở `.claude/rules/design-system.md` mục A):
- `SiteHeader`: "LIVE NHÀ THỜ" + Badge "Đang điều khiển: Laptop phòng chính" + menu nhỏ ([Thoát]; [Tắt hệ thống live] chỉ máy chính, bị khoá khi đang phát, có xác nhận "Tắt hẳn hệ thống? TV sẽ không xem được nữa").
- `ShareLinkCard` (cột phải, cạnh khung Xem live; **1 link chung** cho mọi máy, kèm dòng "Mở link → nhập tên thiết bị → bấm XEM LIVE"):
  - Dòng chính: "Link xem live cho máy khác: **http://192.168.1.10**" + nút to [Sao chép] → toast "Đã sao chép".
  - Dòng phụ nhỏ: "Link dự phòng: http://192.168.1.10:8889/live" + [Sao chép].
  - `lib/copyText.ts`: dùng `navigator.clipboard.writeText` (chỉ chạy trên localhost/https). Không có thì tạo `textarea` ẩn → `select()` → `document.execCommand('copy')` (điện thoại mở qua http). Vẫn lỗi thì bôi chọn sẵn chữ để copy tay.
- `BroadcastHero` (Card đầu trang): trạng thái to bằng chữ đời thường kèm màu. Các trạng thái: "● ĐANG PHÁT SÓNG 00:42:10" (đỏ), "Chưa phát sóng" (xám), "Đang kết nối…", "OBS chưa mở" kèm nút [Mở OBS]. Dòng "Chất lượng: Tốt/Trung bình/Yếu" (≥2000 / 800–2000 / <800 kbps). Nút rất to [BẮT ĐẦU PHÁT] (xanh) / [DỪNG PHÁT] (đỏ, AlertDialog: "Dừng phát? Tất cả TV và Facebook/YouTube sẽ mất hình").
- `LivePreview` (Card "Xem live"): khung 16:9 phát luồng thật bằng WHEP (mock: gradient + "VIDEO LIVE (mô phỏng)"), đè `TickerOverlay` để thấy đúng như TV. Mặc định tắt tiếng, có nút [Bật tiếng] kèm ghi chú "đeo tai nghe để tránh vọng". Chưa phát → "Chưa phát sóng".
- `SceneButtons` ("Đang chiếu", ngay dưới hình trong Card Xem live): `ToggleGroup` nút to theo `obs.scenes`, cảnh hiện tại tô đậm; bấm là đổi ngay.
- `WatchingDevices` (Card **"Thiết bị xem live (4)"**): **chỉ thiết bị `state==='playing'`**, mỗi dòng gồm tên (Tầng 2) và nhãn nhỏ (Samsung TV). Rỗng → "Chưa có thiết bị nào đang xem". Nút [Kết nối lại] ở góc tiêu đề (có xác nhận).
- `TickerCard` (Card "Chữ chạy trên TV"): Textarea ≤200 ký tự có bộ đếm, Select câu có sẵn, Select số lần 1–5 (mặc định 2), [HIỆN CHỮ] [Ẩn], dòng "Đang hiện: …".
- `RestreamCard` (Card "Facebook / YouTube"): đầu thẻ ghi "Internet: Tốt / Chậm / Mất" (mock: Tốt; khi Mất thì nút Phát bị mờ kèm chữ "Nhà thờ đang mất internet, TV nội bộ vẫn xem bình thường"); mỗi dòng: chấm trạng thái + chữ ("Chưa phát" / "Đang phát 00:42" / "Đang thử lại…"), [Phát lên Facebook]/[Dừng] (Dừng có xác nhận). Lỗi viết bằng chữ dễ hiểu. Chưa cấu hình → "Chưa có stream key (nhờ anh Daniel thêm)".
- `TechDetails` (`Collapsible` "Chi tiết kỹ thuật", mặc định đóng): bitrate, OBS kết nối, MediaMTX sẵn sàng, số kết nối, bảng thiết bị đầy đủ (loại, WebRTC/HLS, trạng thái), lỗi FB/YT gốc.
- `PinLogin` (Card giữa màn hình, chỉ ô PIN số + nút "Vào điều khiển"; tên máy tự đoán từ UA). `LockedScreen` ("Đang có X điều khiển từ HH:mm", [Thử lại], [Giành quyền] chỉ máy chính). Toast `sonner` sau mỗi thao tác.

**Trang `/`** (mọi máy xem: TV, laptop, điện thoại; nền tối, dùng được bằng remote: `autoFocus`, ↑↓ chuyển `[data-nav]`, Enter):
- `StartOverlay`: ô "Tên thiết bị này" (lưu localStorage, lần sau điền sẵn và focus vào nút) + nút rất to "▶ XEM LIVE" → mở toàn màn hình + bắt đầu phát.
- `VideoStage` (`<video playsInline>` full màn hình `object-contain`; mock: gradient), `TickerOverlay` (mép trên 5%, khối chữ `inline-block` `bg-black/40 rounded-full px-6` ôm sát chữ, trắng đậm `clamp(28px,3.2vw,56px)`, `text-shadow`; Web Animations API chạy phải→trái `iterations = repeat`, xong/`ticker:hide` → gỡ khỏi DOM), `LiveBadge` (góc dưới trái, mờ sau 5s), `StandbyScreen` (lời chào, `standbyText`, đồng hồ; mùa Giáng sinh thêm gradient đỏ/xanh + tuyết CSS), `UnsupportedScreen`. Con trỏ ẩn sau 3s.
- `MockStatePanel` (chỉ khi mock, ẩn bằng `?clean=1`): chuyển trạng thái để duyệt (Màn nhập tên / Đang kết nối / Đang phát / Màn chờ / Không hỗ trợ / Hiện chữ chạy mẫu).

**Trang `/kiem-tra`** (nền tối, chữ to): `CheckList` (loại TV, UA, độ phân giải, WebRTC/HLS/MSE ✓/✗); `PlaybackTest` ([Thử WebRTC] [Thử HLS], mock thành công sau 1s); [Gửi kết quả về máy chính]. `lib/detectDevice.ts` viết thật luôn (hàm thuần) + test ≥6 UA mẫu, regex theo thứ tự:
  - `/Tizen/i` → `samsung-tizen` "Samsung TV"
  - `/Web0S|webOS|NetCast/i` → `lg-webos` "LG TV"
  - `/AFT[A-Z]/` → `fire-tv`
  - `/Android TV|GoogleTV|BRAVIA|SHIELD/i` → `android-tv`
  - `/SMART-TV|SmartTV|HbbTV/i` → `smart-tv`
  - `/Mobi|Android/i` → `mobile`
  - còn lại → `desktop`

  `getFeatures()`: `webrtc = typeof RTCPeerConnection==='function'`, `hlsNative = !!video.canPlayType('application/vnd.apple.mpegurl')`, `mse = 'MediaSource' in window || 'ManagedMediaSource' in window`.

- **Xong khi:** `npm run dev:web` → anh mở `http://localhost:5173/`, `/dieu-khien`, `/kiem-tra` (và thử trên 1 TV qua `http://<IP máy dev>:5173`), bấm được mọi nút, sao chép link chạy cả trên điện thoại. `qa-tester` chụp ảnh 3 trang. Push `dev`. **PushNotification → dừng chờ anh duyệt/sửa UI.**

### T2. Hạ tầng: MediaMTX + ffmpeg + OBS + mạng (16–17/12, ở nhà thờ, song song T3)
- `mediamtx/mediamtx.yml`: **lấy file mặc định đúng phiên bản đã tải**, chỉ sửa (đối chiếu tên khoá):
  - `api: yes`, `apiAddress: 127.0.0.1:9997`, `rtmp: no`, `srt: no`
  - `webrtcAddress: :8889`, `webrtcLocalUDPAddress: :8189` (IP LAN bơm qua `MTX_WEBRTCADDITIONALHOSTS`)
  - `hlsAddress: :8888`, `hlsVariant: mpegts`, `hlsSegmentDuration: 1s`
  - `authInternalUsers`: `any` + `ips: ['127.0.0.1','::1']` → `publish, api, metrics, pprof`; `any` mọi IP → `read, playback`
  - `paths`: chỉ `live`, `live-aac`. `live.runOnReady` (1 dòng): `ffmpeg -hide_banner -loglevel error -rtsp_transport tcp -i rtsp://127.0.0.1:8554/live -c:v copy -c:a aac -b:a 160k -ar 48000 -f rtsp -rtsp_transport tcp rtsp://127.0.0.1:8554/live-aac`; `runOnReadyRestart: yes`
- `scripts/start-all.ps1` (bản đầu, hoàn thiện ở T10), `open-firewall.ps1` (Admin; `New-NetFirewallRule` Inbound Allow `-Profile Any`, tên `LiveStream-*`, xoá trùng trước: TCP 80/8888/8889, UDP 8189), `test-stream.ps1` (`ffmpeg -re -f lavfi -i testsrc2=size=1280x720:rate=30 -f lavfi -i sine=frequency=440 -c:v libx264 -profile:v baseline -bf 0 -g 60 -tune zerolatency -b:v 2500k -c:a libopus -ar 48000 -f rtsp rtsp://127.0.0.1:8554/live`).
- Anh làm tay (Claude hướng dẫn):
  - **Mạng:** máy chính cắm dây LAN, IP cố định (DHCP reservation). Laptop ở từng tầng và ngoài trời phải cùng dải IP và `ping` được máy chính; khác dải → router tầng đó chuyển AP mode. Tắt client isolation trên wifi chính.
  - **Mạng khi đông người** (anh chụp model router gửi Claude để có hướng dẫn đúng máy):
    - Giữ chỗ IP (DHCP reservation) cho máy chính, TV/laptop xem, điện thoại người vận hành.
    - QoS ưu tiên máy chính + TV.
    - Bật **wifi khách** cho giáo dân: giới hạn ~2 Mbps/máy, lease 1 giờ, cách ly với mạng chính. Đổi mật khẩu wifi chính chỉ thiết bị live dùng.
    - TV/laptop tầng nào gần router thì **cắm dây** vào cổng LAN của router đó.
    - Không có quyền quản trị router → chỉ làm phần cắm dây + 4G dự phòng.
  - **Internet cho FB/YT:** đo speedtest upload trên máy chính (cần ≥5 Mbps ổn định). Chuẩn bị 1 điện thoại 4G/5G làm dự phòng (hotspot hoặc USB tethering).
  - **OBS:**
    - Stream: chọn **WHIP**, Server `http://127.0.0.1:8889/live/whip`.
    - Output: x264/NVENC, CBR 3500 kbps, keyframe 2s, profile **baseline**, **B-frames 0**, zerolatency.
    - Video 1920×1080 (máy yếu 1280×720) 30fps; Audio 48 kHz.
    - Tools → WebSocket Server Settings: bật, cổng 4455, mật khẩu = `OBS_WS_PASSWORD`.
- **Xong khi:** laptop tầng khác mở `http://<IP>:8889/live` thấy hình + tiếng < 1s (đây đã là **dự phòng chạy được**).

### T3. Server khung (17/12)
- `shared/protocol.ts` + `protocol.test.ts`.
- `config.ts`: `DEFAULT_PIN_SHA256 = '93e2a45037eb149bd13e633f2cdd848b0caaa04a4f048df7c49de10fb41a3d16'` (hash của PIN mặc định).
- `env.ts`: `process.loadEnvFile('.env')` nếu có → zod. `CONTROL_PIN` tuỳ chọn (`^\d{4,8}$`, có thì hash lúc khởi động để dùng thay mặc định). `PORT` mặc định 80. `LAN_IP` tuỳ chọn.
- `index.ts`: express json, `/api/*`, `express.static('web/dist')`, SPA fallback, `ws/hub.ts`, khởi động poller. Lỗi cổng 80 → gợi ý `PORT=3000`.
- `lanUrl`: `http://${LAN_IP}` (cổng ≠ 80 thì thêm `:PORT`). Thiếu `LAN_IP` → `os.networkInterfaces()`: IPv4 không internal, dải riêng (192.168/10/172.16–31), bỏ adapter tên chứa `vEthernet|VirtualBox|VMware|WSL|Hyper-V`.
- `mediamtxService.ts`: 2s/lần `GET /v3/paths/list` → `live`, `live-aac` (`ready`, `bytesReceived`, `readers`; **curl xác nhận tên field**); `bitrateKbps = Δbytes*8/1000/Δs`; đổi online → `stream:status`. Export `getStreamState()`, `isAacReady()`.
- `presenceService.ts` (theo từng kết nối WS, không theo `tvId`: 2 máy có thể trùng tên), `ws/hub.ts` (viewer nhận `state` ngay; control sai token → `close(4001)`; dashboard 2s/lần), `GET /api/status`. `realViewerService.ts` + `lib/wsClient.ts` (tự nối lại 2s, parse zod).
- **Xong khi:** `npm start` + `test-stream.ps1` → `streamOnline:true`; tắt → false ≤4s; dashboard có `lanUrl` đúng IP LAN.

### T4. Player thật (17/12)
- `lib/whepClient.ts` → `startWhep(video, url, onFail): Promise<stop>`:
  - `RTCPeerConnection({iceServers:[]})`, `addTransceiver('video'|'audio',{direction:'recvonly'})`.
  - `ontrack` gom các track vào **một** `MediaStream`.
  - offer → chờ ICE gathering xong (≤2s) → `POST` `application/sdp`. `!res.ok` → throw (404 = chưa phát). setRemote answer.
  - Lưu `Location` để `DELETE` khi stop. `failed`/`closed`, hoặc `disconnected` >5s → `onFail`.
- `lib/hlsPlayer.ts` (hls.js `liveSyncDurationCount: 2`; không hỗ trợ thì dùng native `video.src`).
- `hooks/usePlayer.ts`: trạng thái `idle|connecting|playing|offline|error|unsupported`.
  - Chọn chế độ: `?mode=hls` ép HLS; WHEP lỗi (không phải 404) 2 lần liền → HLS.
  - Thử lại sau 2→4→8→10s. Watchdog: `currentTime` đứng 6s → restart.
  - `stream:status online` → thử ngay. `player:restart` → restart **trong trang, không reload**. Mỗi lần đổi trạng thái → gửi `viewer:status`.
- Bấm **XEM LIVE** (`StartOverlay`): `requestFullscreen()` (try/catch) → bắt đầu phát. `play()` vẫn bị chặn (`NotAllowedError`, TV đời cũ) → hiện nút "Bấm để xem" ngay trong trang. `LivePreview` của trang điều khiển dùng chung `whepClient` (role control, **không** tính vào thiết bị xem).
- URL: `http://${location.hostname}:8889/live/whep`, `:8888/live-aac/index.m3u8`.
- **Xong khi:** test pattern + tiếng 440Hz < 1s; `?mode=hls` chạy; tắt/bật ffmpeg → màn chờ → tự phát lại.

### T5. Điều khiển OBS (18/12)
- `obsService.ts` (`obs-websocket-js` v5):
  - Kết nối `OBS_WS_URL` + `OBS_WS_PASSWORD`, rớt thì tự nối lại mỗi 3s.
  - Khi kết nối: `GetSceneList` (`scenes[].sceneName`, `currentProgramSceneName`) và `GetStreamStatus` (`outputActive`).
  - Nghe sự kiện `StreamStateChanged`, `CurrentProgramSceneChanged`, `SceneListChanged` → cập nhật `ObsState` → dashboard.
  - Hàm `startStream()` (`StartStream`), `stopStream()` (`StopStream`), `setScene(name)` (`SetCurrentProgramScene`).
  - `launch()`: chưa kết nối thì `spawn(OBS_PATH, ['--disable-shutdown-check','--minimize-to-tray'], {cwd: dirname(OBS_PATH), detached:true})`.
  - **Gọi thử để xác nhận tên request/event với bản OBS đã cài.**
- `obsRoutes.ts` + controller (zod `sceneName`), qua `requireControl`. Nối `BroadcastHero`, `SceneButtons` vào service thật. Test với client OBS giả.
- **Xong khi:** từ trang web, Bắt đầu/Dừng phát và đổi cảnh thì OBS làm theo; tắt OBS → trang hiện "OBS chưa mở" + [Mở OBS] chạy được.

### T6. Chữ chạy thật (18/12)
- `tickerService.ts`: `show` → `{id, text, repeat, startedAt}`, `expiresAt = startedAt + repeat*(text.length*120 + 12000)` ms, hết hạn tự `hide()`; broadcast. Test fake timers. `tickerRoutes.ts` (zod: trim 1..200, repeat 1..5 mặc định 2). TV vào giữa chừng → chạy 1 lượt.
- **Xong khi:** chữ chạy đè video đúng số lần rồi biến mất trên mọi TV và trong khung Xem live; Ẩn → mất ngay.

### T7. Đăng nhập + khoá 1 máy + tắt hệ thống (18/12)
- `isLocalRequest.ts`: loopback **hoặc** trùng IPv4 của máy (`os.networkInterfaces()`).
- `controlLock.ts` (test đầy đủ): `lock = {token, deviceName, ip, since, lastSeen}|null`.
  - `login`: máy chính bỏ qua PIN. Máy khác: so `sha256(pin)` với hash đang dùng (từ `.env` hoặc `DEFAULT_PIN_SHA256`) bằng `crypto.timingSafeEqual`. Khoá còn hiệu lực (`now-lastSeen ≤ 30s`) → `{locked, holder, since, canTakeover: isLocal}`.
  - `takeover`: chỉ máy chính → `onRevoked(old,'takeover')`.
  - `touch`, `verify`, `logout`; quét 5s/lần, hết hạn → `onRevoked`.
  - Test (dùng PIN giả + hash của nó, không dùng PIN thật): PIN đúng vào được, PIN sai bị từ chối, `.env` ghi đè được.
- `rateLimit.ts` (≥5 lần sai/60s/IP → 429), `requireControl.ts` (Bearer → verify + touch, sai → 403), `controlRoutes.ts`, `tvRoutes.ts`.
- `systemService.ts` + `systemRoutes.ts`: `shutdown()` chỉ máy chính, từ chối khi OBS đang phát.
  - Thứ tự: dừng restream → `taskkill /IM mediamtx.exe /F` → trả 202 → 500ms sau `process.exit(0)`.
  - Trang hiện "Hệ thống live đã tắt. Bấm đúp BẬT HỆ THỐNG LIVE để bật lại".
- `realControlService.ts` + `useControlSession.ts` (token `sessionStorage`; ping 10s; `control:revoked`/4001 → `LockedScreen`).
- **Xong khi:** máy chính vào thẳng; điện thoại nhập đúng PIN vào được; máy thứ 2 bị chặn; đóng tab 30s → máy khác vào được; Giành quyền làm máy kia văng ra; curl không token → 403; Tắt hệ thống tắt hết tiến trình (kiểm bằng `tasklist`).

### T8. Facebook/YouTube (19/12)
- `restreamService.ts`: mỗi target `{desired, proc, state, since, lastError}`.
  - `start`: thiếu URL → 400; `!isAacReady()` → 409. Chạy `spawn('ffmpeg',['-hide_banner','-loglevel','warning','-rtsp_transport','tcp','-i',RESTREAM_SOURCE,'-c','copy','-f','flv',URL])`.
  - Sống >5s → `running`. Lưu 5 dòng stderr cuối làm `lastError`, **che stream key**.
  - Thoát ngoài ý muốn khi `desired` → `retrying`, chạy lại sau 3s.
  - `stop`: ghi `'q'` vào stdin, 3s chưa thoát → `kill()`. `SIGINT` → dừng hết.
  - Test với `spawn` giả.
- `restreamRoutes.ts`; nối `RestreamCard`.
- `internetService.ts`: mỗi 30s `fetch('https://www.google.com/generate_204', {signal: AbortSignal.timeout(5000)})`. Trả 204 dưới 800ms → `ok`, chậm hơn → `slow`, lỗi/timeout 2 lần liền → `down`. Đưa vào dashboard. Test với fetch giả.
- **Xong khi:** YouTube Studio nhận hình + tiếng; Dừng phát OBS → `retrying` → phát lại thì tự chạy tiếp.

### T9. `/kiem-tra` thật (19/12)
- `realDeviceService.ts` → `POST /api/devices/report`; `deviceReportService.ts` ghi `data/device-reports.json` (≤200 bản) + log 1 dòng; `PlaybackTest` dùng `whepClient`/`hlsPlayer` thật, đo thời gian ra hình.

### T10. Cài đặt 1 chạm + biểu tượng + tài liệu cho người không biết code (19/12)
Mọi script: PowerShell 5.1, chạy lại nhiều lần không hỏng, ghi log `logs/*.log`, thông báo tiếng Việt, lỗi thì in "Hãy chụp màn hình gửi anh Daniel".
- `Cai-dat.cmd` → `cai-dat.ps1` (tự xin quyền Admin):
  - `winget install --silent --accept-package-agreements --accept-source-agreements` cho `Git.Git`, `OpenJS.NodeJS.LTS`, `Gyan.FFmpeg`, `OBSProject.OBSStudio` (máy không có winget → in link cài tay), rồi làm mới PATH.
  - Clone repo công khai vào `C:\LiveStream` (đã có thì bỏ qua), checkout `main`.
  - Tải `mediamtx.exe` (GitHub API `repos/bluenviron/mediamtx/releases/latest`, asset `*windows_amd64.zip`, chỉ giải nén exe).
  - `npm ci` → `npm run build`.
  - Tạo `.env`: **không hỏi PIN** (dùng mặc định); hỏi giờ bắt đầu cho `STANDBY_TEXT` và stream key FB/YT (Enter để bỏ qua). `OBS_WS_PASSWORD` tự sinh và ghi vào `%APPDATA%\obs-studio\plugin_config\obs-websocket\config.json` (`server_enabled`, `server_port`, `auth_required`, `server_password`; OBS phải đang tắt; **xác nhận tên khoá** với file OBS tự tạo, sai thì hướng dẫn bật tay).
  - Chạy `open-firewall.ps1`.
  - Tạo 2 biểu tượng Desktop (WScript.Shell): **BẬT HỆ THỐNG LIVE**, **CẬP NHẬT PHẦN MỀM**.
  - **Không** đăng ký tự chạy khi bật máy.
  - Cuối cùng in IP máy chính + link cho TV.
- `start-all.ps1`:
  - Đã chạy thì bỏ qua: cổng 80 đang nghe, tiến trình mediamtx đang chạy.
  - Lấy IPv4 LAN → đặt `MTX_WEBRTCADDITIONALHOSTS` và `LAN_IP` → chạy MediaMTX ẩn → chờ API.
  - Chạy `npm start` ẩn, log vào `logs/`. `stop-all.ps1` dừng cả hai.
- `Phat-song.cmd`: gọi `start-all` (hiện cửa sổ nhỏ "Đang khởi động hệ thống live…") → mở OBS nếu chưa mở (`--disable-shutdown-check --minimize-to-tray`, cwd thư mục OBS) → mở trang điều khiển thành **cửa sổ riêng như phần mềm**: `msedge.exe --app=http://localhost/dieu-khien --no-first-run` (Daniel chọn 16/12; không thanh địa chỉ, không tab, có biểu tượng riêng dưới taskbar).
- `Cap-nhat.cmd`:
  - Hệ thống đang phát (API báo `streaming`) thì từ chối.
  - Không thì: `stop-all` (nếu đang chạy) → `git pull --ff-only origin main` (lỗi thì báo gọi anh Daniel, không tự reset) → `npm ci` → `npm run build` → "Xong. Bấm BẬT HỆ THỐNG LIVE khi cần phát".
- Máy xem live **không có script cài đặt** (Daniel chốt 15/12): chỉ mở link trong trình duyệt. Tài liệu hướng dẫn tắt chế độ ngủ trên laptop và lưu dấu trang trên Smart TV.
- `uu-tien-4g.ps1 on|off` (Admin, cho người kỹ thuật, không để ra Desktop):
  - `on`: tìm adapter 4G (USB tethering / wifi hotspot điện thoại) → `Set-NetIPInterface -InterfaceMetric 10` cho 4G, 100 cho Ethernet. Internet đi 4G; mạng LAN (cùng dải) vẫn đi dây nhờ route on-link.
  - `off`: trả về `-AutomaticMetric Enabled`.
  - In kết quả `Test-NetConnection 8.8.8.8` và IP LAN để xác nhận TV vẫn vào được.
- Tài liệu (viết cho người không biết code, câu ngắn, có ảnh chụp màn hình sau; **không ghi PIN**, ghi "hỏi anh Daniel"):
  - `HUONG-DAN-CAI-DAT.md`:
    - Máy chính, laptop xem, Smart TV, lấy stream key cố định FB/YT.
    - Mục **"Chuẩn bị mạng"**: cắm dây, giữ chỗ IP, QoS, wifi khách giới hạn tốc độ, đo speedtest, cách dùng `uu-tien-4g.ps1`.
  - `HUONG-DAN-SU-DUNG.md` (1 trang in ra; thứ tự: **bật máy chính + PHÁT SÓNG trước, rồi mới bật TV**; bảng "Nếu… thì…": TV đứng hình → [Kết nối lại các thiết bị] → F5 → link dự phòng → HDMI; "OBS chưa mở" → [Mở OBS]; TV báo không vào được trang → kiểm máy chính đã bấm PHÁT SÓNG chưa rồi F5).
  - `OBS-HUONG-DAN.md` (dựng cảnh; cảnh phụ đặt tên bắt đầu `_`; lời bài hát = Text source mép dưới, bật/tắt con mắt + hotkey; mức tiếng đỉnh khoảng −10 dB; Sync Offset).
  - Runbook trong HUONG-DAN-SU-DUNG: trước lễ 60 phút (cắm dây; **tạm dừng Windows Update**; tắt sleep máy chính + TV); trong lễ; sau lễ (DỪNG PHÁT → Tắt hệ thống live).
- **Xong khi:** trên một máy Windows sạch (hoặc tài khoản Windows mới), chạy `Cai-dat.cmd` từ đầu tới cuối không lỗi. Bấm đúp BẬT HỆ THỐNG LIVE thì mọi thứ lên; Tắt hệ thống live thì không còn tiến trình nào.

### T11. Kiểm thử tổng + chạy thử thật (19–23/12)
- Merge `dev` → `main` (anh duyệt) → cài lên máy nhà thờ bằng `Cai-dat.cmd`.
- 19/12: `/kiem-tra` trên **từng TV** → Claude đọc `data/device-reports.json` chỉnh fallback nếu cần.
- **20/12 (Chúa nhật): chạy thử trong giờ lễ thật** (người vận hành tự làm theo HUONG-DAN-SU-DUNG, anh chỉ quan sát).
- 21–22/12: sửa lỗi → merge `main` → bấm CẬP NHẬT PHẦN MỀM.
- 23/12: tổng duyệt. 24/12: đêm Giáng sinh.

### T12. Thiết bị trình chiếu: nhiều máy + FreeShow (18/12, Daniel chốt qua hộp câu hỏi)
- [x] Bảng máy trình chiếu (PowerPoint qua `Gui-loi-bai-hat.cmd`, FreeShow máy chủ tự tìm trong LAN qua cổng Stage 5511, quét mỗi 60 giây + nút "Tìm máy FreeShow"), chọn 1 máy lên hình, máy mất liên lạc gỡ được.
- [x] Mỗi máy nhớ cách hiện riêng (`data/projectors.json`): Tắt · Lời tự động · Cửa sổ nhỏ (4 góc, 3 cỡ) · Toàn màn hình · Xoá nền xanh lá.
- [x] Lời tự động: luật nhận tựa đề / lời / home / khác (`shared/slideKind.ts`, thử trên 9 show FreeShow + 10 file PowerPoint mẫu); tựa đề font Playfair Display, lời Be Vietnam Pro, dải đáy hết bề ngang mờ dần; nút "Ẩn slide này".
- [x] Trang vào xem gọn ~50% trên máy tính/điện thoại (TV giữ cỡ to), tự điền tên máy, "Kiểm tra nhanh" hiện số trễ ms.
- [x] Hướng dẫn chỉnh OBS trễ thấp: `docs/OBS-HUONG-DAN.md` mục 6.
- [ ] Thử thật: FreeShow chiếu bài hát (ảnh khung hình cho Cửa sổ nhỏ / Toàn màn hình chưa thử được vì cần người bấm chiếu), 2 laptop cùng lúc.

### T13. Phòng phát: tab trong `/dieu-khien` (Daniel chọn 18/12, giữ OBS làm máy ghép hình + mã hoá)
- [x] Daniel duyệt UI 18/12: lưới cảnh có ảnh nhỏ, bấm ô là lên sóng ngay; bàn âm thanh kéo âm lượng + tắt tiếng; điện thoại có tab thứ 5.
- [x] Hình đang lên sóng, lưới cảnh (ảnh nhỏ 1 hình/giây qua `GetSourceScreenshot`), chuyển cảnh mờ 0,3 giây / cắt, bàn âm thanh (`InputVolumeMeters`, `SetInputVolume`, `SetInputMute`). `studioService` + WebSocket `role=studio`.
- [ ] Thử với OBS thật của nhà thờ (tên chuyển cảnh, nguồn tiếng, ảnh nhỏ).

### T14. Điện thoại làm camera (Daniel chọn 18/12: link https, không cài app)
- [x] Mỗi điện thoại 1 link/mã QR riêng, cổng mới **8443/tcp** (https, chứng chỉ tự ký `selfsigned`, `open-firewall.ps1` thêm rule `LiveStream-Camera`); server chuyển tiếp WHIP tới MediaMTX nên MediaMTX vẫn chỉ nhận hình từ chính máy chính; tự tạo cảnh "Điện thoại N" trong OBS; viền đỏ trên điện thoại khi đang lên sóng. Thử thật với MediaMTX tạm + Chromium camera giả.
- [ ] Thử điện thoại thật (Android + iPhone) và Browser Source trong OBS thật; máy nhà thờ chạy lại `open-firewall` (hoặc Cai-dat) sau khi cập nhật.

### T15. Báo mất kết nối / kết nối kém + link camera ngắn (18/12, Daniel chốt qua hộp câu hỏi)
- [x] Hộp "Điện thoại làm camera" hết tràn ngang: link xuống dòng hiện đủ, điện thoại xếp dọc (QR ở giữa).
- [x] Mã link camera 6 ký tự (bỏ ký tự dễ nhầm), mã cũ tự đổi; 1 địa chỉ mở sai 10 lần/phút thì tạm chặn.
- [x] Đo đường truyền: phiên gửi hình vào MediaMTX (`/v3/webrtcsessions/list`, mất > 2% gói hoặc đứng hình) → điện thoại làm camera "Mạng yếu"/"Ngừng kết nối", OBS → máy chủ "Kết nối kém"; máy xem tự chấm và gửi `quality`; máy đang xem rớt mạng hiện "Mất kết nối" 1 phút; nguồn tiếng ngưng báo mức quá 5 giây = "Mất kết nối".
- [x] Dòng chữ đỏ/vàng (`ConnectionNote`) ở ô cảnh điện thoại, khung hình live, Thiết bị trình chiếu (kể cả "Chưa nhận được ảnh slide" + cách thêm Current output trong FreeShow), bàn âm thanh, FB/YT, Thiết bị xem live.
- [x] FreeShow không lên hình kiểu Cửa sổ nhỏ / Toàn màn hình: nguyên nhân là màn hình Stage chưa có mục **Current output** (FreeShow ≥ 1.6.4 chỉ gửi ảnh khi có mục này). Đã ghi hướng dẫn trong `docs/HUONG-DAN-SU-DUNG.md`.
- [ ] Thử thật: thêm Current output trong FreeShow, điện thoại thật tắt wifi giữa chừng, rút dây soundcard.

### T16. Sửa trình chiếu + mã QR link xem live (19/12, Daniel chốt qua hộp câu hỏi)
- [x] Xoá nền xanh giữ lại hộp nền mờ của slide (tách nền theo màu xanh hay gặp nhất).
- [x] Lời tự động: cỡ chữ cố định 3cqw ≈ 58px, dải nền mờ đen 55% sau lời + tựa đề, tựa đề bỏ icon ♪.
- [x] Thẻ Thiết bị trình chiếu: bỏ khung xem trước, đổi chỗ với Thiết bị xem live. Link xem live có mã QR (bấm phóng to).
- [x] FreeShow chỉ lên slide đầu / bật tắt: FreeShow chỉ gửi ảnh lúc chuyển slide (~0,2–1 giây), server bỏ ảnh 0,8 giây đầu + chỉ nhận 2 ảnh/giây nên slide sau không có ảnh. Sửa: lấy ảnh cuối khi FreeShow ngừng gửi 250 ms, giữ ảnh cũ tối đa 3 giây.
- [x] Thử thật với FreeShow 192.168.1.27: máy chiếu HDMI đen do ô Current output của FreeShow chụp bằng GPU → bật "Disable hardware acceleration" trong FreeShow; server bỏ ảnh trùng khi hình đứng yên.

### T17. Cập nhật từ trang điều khiển + tự dọn tiến trình + hướng dẫn mới (19/12, Daniel chốt qua hộp câu hỏi)
- [x] Cài đặt → mục Cập nhật phần mềm: tự hỏi GitHub có bản mới, nút CẬP NHẬT HỆ THỐNG LIVE (chỉ máy chính, không khi đang phát), trang chờ server bật lại rồi tự tải lại.
- [x] BẬT HỆ THỐNG LIVE / Cập nhật: đóng OBS (như bấm X, 15 giây thì buộc tắt) rồi mở lại; tắt node/MediaMTX/ffmpeg còn sót; phần mềm lạ giữ cổng thì hỏi rồi đóng nhẹ để nó hỏi lưu; đang phát thì hỏi Y.
- [x] Biểu tượng BẬT HỆ THỐNG LIVE thêm trong thư mục C:\LiveStream (gitignore `/*.lnk`).
- [x] Viết lại HUONG-DAN-CAI-DAT (gộp OBS + FreeShow, link tải chính thức, Disable hardware acceleration) và HUONG-DAN-SU-DUNG; README có hướng dẫn nhanh; xoá OBS-HUONG-DAN.md (đã gộp).
- [ ] Thử thật trên máy nhà thờ: bấm cập nhật trên web khi có bản mới trên main; bấm BẬT khi OBS đang mở.
- [x] (19/12 chiều) Bộ cài tạo biểu tượng BẬT ở Desktop của người đang đăng nhập (chủ explorer.exe), không còn ghi Desktop chung (có máy không hiện); bỏ biểu tượng CẬP NHẬT PHẦN MỀM ngoài Desktop (cập nhật trong Cài đặt, dự phòng `scripts\Cap-nhat.cmd`); bộ cài kiểm lại biểu tượng sau khi tạo.
- [x] (19/12 chiều) 2 PDF có ảnh: `docs/pdf/Huong-dan-Cai-dat.pdf`, `docs/pdf/Huong-dan-Su-dung.pdf` (ảnh OBS 33, FreeShow 1.6.8, trang web dữ liệu giả; nguồn `docs/pdf/_nguon/`).
- [ ] Cài lại bằng `Cai-dat.cmd` trên máy sạch: biểu tượng hiện trên Desktop.

### T18. Sửa lỗi sau buổi thử ở nhà thờ 19/12 tối (20/12, Daniel chốt qua hộp câu hỏi)
- [x] FreeShow cắm dây không được tìm thấy: dò dải /24 của **mọi** card mạng máy chính (wifi + dây) + các máy trong bảng ARP (cả 169.254.x.x khi cắm dây thẳng). Daniel chọn chỉ sửa cách dò, không thêm bước Firewall vào hướng dẫn.
- [x] FreeShow qua wifi đổi slide chậm > 10 giây: (1) hỏi thăm kết nối mỗi 4 giây, không trả lời thì nối lại ngay (trước đây chờ ~45 giây), nối lại sau 1–3 giây; (2) Cửa sổ nhỏ/Toàn màn hình chỉ nhận ảnh 2,5 giây sau mỗi lần đổi slide (+ 1 đợt mỗi 10 giây) thay vì liên tục ~16 ảnh/giây làm nghẽn wifi.
- [x] Chữ chạy giật trong khung Xem live (chạy lại từ đầu mỗi 2 giây khi trang nhận dữ liệu mới) và chạy 3–5 lần bị cắt: chữ chỉ chạy lại khi là chữ mới; server tự ẩn muộn hơn (ước lượng dư, câu dài không bị cắt lượt cuối).
- [x] Thẻ **Màn chờ trên TV** dưới thẻ Chữ chạy (bỏ khỏi Cài đặt); hướng dẫn + 2 PDF cập nhật.
- [ ] Thử thật ở nhà thờ: máy FreeShow cắm dây hiện trong danh sách; máy wifi đổi slide < 2 giây ở cả Lời tự động và Cửa sổ nhỏ; chữ chạy 3 lần trên TV + khung Xem live.

### T19. Sửa lỗi buổi thử sáng 20/12 + rà code âm thanh/trình chiếu/camera (Daniel chốt qua hộp câu hỏi)
- [x] FreeShow hiện liên tục "Output screen capture enabled…": nguyên nhân là cứ 10 giây và mỗi lần đổi slide lại huỷ rồi đăng ký nhận ảnh. Đổi sang chụp từng tấm (`OUTPUT_FRAME`, PNG, 1 tấm/lần đổi slide + 10 giây/lần); FreeShow không trả lời 2 lần thì quay về cách cũ.
- [x] Slide không lên live: OBS thiếu lớp "Lời bài hát (tự động)" ở cảnh. Giờ kiểm mọi cảnh khi OBS nối và khi danh sách cảnh đổi, thiếu thì hiện nút "Thêm vào OBS".
- [x] Trình chiếu: bật lại server không bị máy khác chiếm chỗ máy đã chọn (chờ 45 giây); FreeShow mất nối giữ slide 5 giây; PowerPoint gửi lại ảnh sau khi nối lại + 30 giây/lần.
- [x] Camera: không xoá được điện thoại đang lên sóng; xoá thì ngắt phiên trong MediaMTX; khoá màn hình/cuộc gọi thì tự mở lại camera; link sai thì ngừng hỏi (không bị khoá 429).
- [x] Phát hình/âm thanh: mất wifi chốc lát không đẩy TV sang HLS; ở HLS thì 60 giây/5 phút thử lại WebRTC; server không sập khi dừng FB/YT; thanh kéo âm lượng không bị khoá; TV không tạo bộ đo tiếng.
- [x] Trang điều khiển 2 cột tự xếp (hết khoảng trắng dưới Xem live); logo nhà thờ thay ngôi sao quanh năm; cập nhật không tạo thêm biểu tượng trên Desktop.
- [x] Thử trên laptop 20/12 7:30: OBS laptop chưa có lớp "Lời bài hát (tự động)" ở cảnh nào (khung vàng nằm khuất cuối thẻ) → đã thêm qua OBS WebSocket, slide lên live. FreeShow 1.6.8 **không gửi OUT khi đổi slide** (chỉ OUT_SLIDE_CACHE) nên ảnh chỉ đổi theo nhịp 10 giây, Lời tự động đứng lời: giờ hỏi OUT khi có OUT_SLIDE_CACHE + mỗi giây; đo trên FreeShow thật ảnh có sau ~1,5 giây. Nhận ảnh do máy khác xin thì chờ 1 nhịp rồi mới xin (FreeShow giới hạn 0,7 giây chung cho mọi máy).
- [x] Laptop bản 3228610: đổi slide lên OBS ~1,75 giây. Ảnh chụp 1 giây sau khi bấm còn slide cũ (cửa sổ Output của FreeShow đang ẩn nên vẽ chậm): sau khi đổi slide chụp tới khi 2 tấm liền nhau giống nhau (2–3 tấm, cách 1 giây).
- [x] Lớp trình chiếu **tự thêm + giữ trên cùng** (Daniel chốt qua hộp câu hỏi): OBS nối / có cảnh mới thì tự thêm; có nguồn mới / đổi thứ tự thì đưa lớp lên trên cùng; khung vàng "Thêm vào OBS" chỉ khi OBS từ chối, ở đầu thẻ. Hướng dẫn cài đặt + PDF cập nhật.
- [x] Thử trên máy dev (Daniel không ở gần laptop): OBS không có lớp → server tự thêm vào 4 cảnh; cảnh mới/nguồn mới/kéo lớp xuống → lớp tự lên trên cùng (~0,1 giây); Toàn màn hình ~2,6 giây (Output FreeShow ẩn), Lời tự động < 0,1 giây.
- [x] "BẬT HỆ THỐNG LIVE"/cập nhật đóng OBS đang ở khay trong ~1 giây (trước chờ 15 giây rồi buộc tắt), Daniel chọn sửa qua hộp câu hỏi.
- [x] Thử trên laptop bản 473d1c0: slide lên OBS 1,5–1,8 giây; lớp tự thêm + giữ trên cùng chạy đúng; live có slide.
- [ ] Thử ở nhà thờ trưa 20/12.

### T20. Ghi hình khi đang phát (20/12, Daniel chốt qua hộp câu hỏi): **đã bỏ 21/12** (Daniel quyết, gỡ toàn bộ code)
- [x] Nút GHI HÌNH / DỪNG GHI cạnh DỪNG PHÁT (máy tính + điện thoại), thời gian ghi, chỗ trống ổ đĩa (vàng < 30 phút, đỏ < 15 phút)
- [x] Cài đặt "Nơi lưu bản ghi hình" + [Chọn thư mục…] (hộp chọn thư mục Windows, chỉ máy chính). Để trống: ghi tạm vào `data/ban-ghi-tam`, dừng ghi thì hỏi lưu ở đâu (nhớ cho lần sau được)
- [x] Đóng trang lúc đang ghi: hộp "Rời trang web?" của trình duyệt; trang bật ghi đóng > 30 giây mà không còn trang điều khiển nào mở → dừng ghi + xoá bản ghi (Daniel chọn); tải lại trang không mất
- [x] Dừng phát / Tắt hệ thống thì dừng ghi + lưu; toast "Đã lưu bản ghi" + [Mở thư mục] (máy chính)
- [ ] Thử trên máy nhà thờ: ghi 1 buổi thật, kiểm tra file mở được

### T21. Tối 21/12 trước buổi tổng duyệt (Daniel chốt qua hộp câu hỏi)
- [x] Bỏ hẳn Ghi hình (T20): gỡ 17 file + mọi chỗ nối; Cài đặt cũ có `recordFolder` vẫn đọc được.
- [x] TV LG 65UP7550PTC (webOS 6 ≈ Chrome 79) mở link chỉ trắng màn hình: bản dựng cũ có `?.` `??` `||=` `static {}`. `web/vite.config.ts` dựng cho Chrome 64+ (plugin-legacy + polyfill, gỡ `@layer` của Tailwind v4). Kiểm bằng cây cú pháp: không còn cú pháp mới hơn Chrome 79; Edge mới vẫn chạy đúng.
- [x] Thẻ Xem live: danh sách nguồn của cảnh đang phát, bấm 1 nguồn = chỉ chiếu nguồn đó (Daniel chọn). Có ở tab Phát sóng trên điện thoại.
- [x] YouTube đứng/đen khi trang điều khiển che Chrome: nút "Mở Chrome cho live" (hồ sơ riêng, tắt chế độ ngừng vẽ khi bị che).
- [x] Thẻ Thiết bị trình chiếu: nút chuyển "Nhận slide qua: Dây HDMI (OBS) / Mạng nội bộ". HDMI: chọn nguồn OBS, Tắt · Lời tự động · Cửa sổ nhỏ · Toàn màn hình · Xoá nền xanh làm thẳng trong OBS (3 cảnh phụ `_HDMI …`). Lời tự động có 3 cách (Daniel chọn làm cả 3 để thử): chữ qua mạng · lọc chữ trắng (Luma Key) · đọc chữ trên hình (tesseract.js tiếng Việt, ~0,6 giây/slide trên máy dev).
- [x] Biểu tượng Desktop "Live Nhà Thờ" + logo nhà thờ (`scripts/live-nha-tho.ico`); cập nhật đổi tên biểu tượng cũ, không tạo thêm. Hướng dẫn + 2 PDF cập nhật.
- [ ] Thử TV LG thật sau khi máy chính chạy bản mới; thử HDMI với bộ chia + card thu thật; thử 3 cách Lời tự động với slide FreeShow thật; thử nút Mở Chrome cho live với OBS Window Capture.
- [x] Bộ cài `scripts/cai-dat.ps1` (dòng 4, 131, 192): chữ màn chờ ở thẻ "Màn chờ trên TV", không còn trong Cài đặt (PS 5.1 parse 0 lỗi).

#### Việc còn dở (ghi khuya 21/12 cho phiên sau, làm theo thứ tự)

1. **Đưa bản mới vào chạy trên máy dev (192.168.1.25).** `web/dist` ĐÃ dựng lại khuya 21/12 (Daniel cho phép; kiểm cú pháp Chrome 79: đạt). Còn: Tắt hệ thống live rồi bật lại để chạy server mới (trang điều khiển cần server mới).
   - `npm run build` (tsc -b + vite build → `web/dist`). Bản dựng thử vào thư mục tạm 21/12 đã đạt; 370 test, tsc, lint pass.
   - Kiểm bản dựng cho TV cũ: đọc cây cú pháp các file `web/dist/assets/*.js` bằng `acorn` (có sẵn trong node_modules), không được còn `ChainExpression` (`?.`), `??`, `||=` `&&=` `??=`, `StaticBlock`, method `#private` (cách làm: CLAUDE.md, mục Gotchas "TV đời cũ"). Không tìm bằng chữ: `?.5` trong số thập phân không phải lỗi.
   - Dựng xong thì trang TV (`/`, `/kiem-tra`) chạy được ngay với server cũ (giao thức máy xem không đổi). **Trang điều khiển cần server mới** (dashboard có thêm `sources`, `lyrics.source`, `lyrics.hdmi`): DỪNG PHÁT → menu ☰ → Tắt hệ thống live → bấm đúp biểu tượng. Chưa bật lại mà tải lại trang điều khiển thì trang không hiện dữ liệu.
2. **Thử thật** (chưa thử với OBS thật vì lúc làm OBS đang phát):
   - **TV LG 65UP7550PTC:** mở `http://<IP>` → phải thấy màn hình XEM LIVE (hết trắng) → bấm XEM LIVE có hình (WebRTC hoặc tự chuyển HLS). Mở `/kiem-tra` → Gửi kết quả → đọc `data/device-reports.json`. Vẫn trắng thì có thể thiếu hàm (không phải cú pháp): hạ `OLD_BROWSERS` / `modernTargets` trong `web/vite.config.ts` hoặc thêm polyfill.
   - **Nguồn trong cảnh:** bấm từng nguồn → trong OBS chỉ nguồn đó bật mắt; "Lời bài hát (tự động)" và lớp `_HDMI …` giữ nguyên.
   - **Mở Chrome cho live:** Chrome mở với hồ sơ `data/chrome-live` (cờ ở `server/src/lib/chrome.ts`). OBS Window Capture chọn cửa sổ đó; để trang điều khiển che Chrome → hình YouTube trong Xem live phải chạy, không đứng. Vẫn đứng: thử thêm cờ, hoặc chuyển sang Browser Source YouTube trong OBS. OBS Window Capture khớp cửa sổ theo tiêu đề (đổi theo tên video) nên có thể bắt nhầm Chrome thường: đóng Chrome thường.
   - **HDMI** (Daniel chưa có bộ chia + card thu): thử bằng nguồn có sẵn, vd Window Capture cửa sổ Output của FreeShow, làm "Hình HDMI". Kiểm:
     - OBS có 3 cảnh `_HDMI hình (tự động)`, `_HDMI lọc chữ (tự động)`, `_HDMI dải lời (tự động)`.
     - Mỗi cảnh của người vận hành có 2 lớp `_HDMI …` ngay dưới "Lời bài hát (tự động)".
     - Cửa sổ nhỏ đúng góc/cỡ, Toàn màn hình phủ kín, Xoá nền xanh chạy (`chroma_key_filter_v2` trên cảnh `_HDMI hình`).
     - Code: `server/src/services/obsHdmi.ts`, `hdmiLayout.ts`, `hdmiService.ts`.
   - **3 cách Lời tự động qua HDMI:**
     - (a) Chữ qua mạng: FreeShow/PowerPoint nối mạng, lời hiện ở dải đáy, không xin ảnh (log không có chụp ảnh FreeShow).
     - (b) Lọc chữ trắng: chỉnh theo slide thật `LUMA_SETTINGS` (`obsHdmi.ts`, `luma_min` 0.55) và vùng cắt `BAND_SOURCE_CROP` 0.3 / `BAND_HEIGHT` 0.24 (`hdmiLayout.ts`).
     - (c) Đọc chữ: dòng "Chữ đọc được" đổi khoảng 1 giây sau khi đổi slide. Rủi ro: `GetSourceScreenshot` của card thu HDMI khi nguồn không hiện ở cảnh nào có thể ra hình đen/cũ. Gặp thì giữ 1 lớp nguồn HDMI luôn bật, hoặc tắt "Deactivate when not showing" của Video Capture Device. Ngưỡng đổi slide `CHANGE_LEVEL` 6 / `STABLE_LEVEL` 2.5 (`hdmiOcr.ts`). Engine `server/src/lib/ocrEngine.ts` (tesseract.js + `@tesseract.js-data/vie` 4.0.0_best_int, ~0,6 giây/slide trên máy dev).
   - **Biểu tượng:** máy nhà thờ sau khi cập nhật thì biểu tượng BẬT HỆ THỐNG LIVE trên Desktop người dùng phải thành "Live Nhà Thờ" + logo. Biểu tượng ở Desktop chung (Public) cần quyền Admin: cập nhật từ web không đổi được, giữ tên cũ (vẫn bấm được) cho tới khi chạy lại `Cai-dat.cmd`.
3. **Commit + push:** chưa commit (Daniel muốn xem diff trước).
   - Gợi ý tách commit: (1) `/init` CLAUDE.md + nhật ký + checklist + rules · (2) bỏ Ghi hình · (3) TV cũ (`web/vite.config.ts`, package.json) · (4) nguồn trong cảnh + Chrome cho live · (5) HDMI + 3 cách Lời tự động (+ tesseract.js) · (6) biểu tượng Live Nhà Thờ + script + tài liệu/PDF.
   - Trước khi push chạy kiểm bí mật mục 4 (đã chạy 21/12: sạch).
   - Sau đó Daniel duyệt merge `dev` → `main` để máy nhà thờ cập nhật trước tổng duyệt 22/12. Cập nhật chạy `npm ci`, nên tải thêm tesseract.js + `@tesseract.js-data/vie` + `@vitejs/plugin-legacy`, `@csstools/postcss-cascade-layers`, `postcss`, `terser`; cần internet.
4. **Hướng dẫn sử dụng cho 3 tính năng mới** (Xem live → Nguồn trong cảnh; Chiếu YouTube; Slide qua HDMI + 3 cách lời): khuya 21/12 đã giao agent viết `docs/HUONG-DAN-SU-DUNG.md`, `HUONG-DAN-CAI-DAT.md`, `docs/pdf/_nguon/` và dựng lại 2 PDF. Phiên sau: `git diff docs/` để xem xong chưa; chưa có thì viết theo mục 2 ở trên (kiểu viết: CLAUDE.md, mục Tài liệu).
5. **Ghi chú khác:**
   - Máy nhà thờ có thể đã bấm GHI HÌNH (bản 20/12). Khi đó OBS vẫn giữ đường dẫn ghi `…\data\ban-ghi-tam` (Settings (Cài đặt) → Output (Đầu ra) → Recording Path). Bỏ tính năng không đặt lại đường dẫn này; bản ghi cũ vẫn nằm trong `data\ban-ghi-tam`.
   - App cho TV LG cài bằng USB: không làm được (webOS chỉ cài từ LG Content Store hoặc Developer Mode qua mạng). Nếu Daniel muốn: đầu Android TV + app nhỏ tự mở link, cài APK từ USB. Để sau Giáng sinh.
   - File thử nằm ngoài repo (thư mục tạm, có thể mất): kiểm cú pháp TV cũ, đo OCR, tạo `.ico`. Cần dùng lại thì viết lại theo mô tả ở trên.

### T22. 22/12 (Daniel chốt qua hộp câu hỏi, push `dev` + `main`)
- [x] **Chrome cho live tự thêm nguồn:** bấm "Mở Chrome cho live" → thêm Window Capture `Chrome cho live` (WGC, co vừa khung, **đang ẩn**) vào cảnh đang phát, chờ cửa sổ Chrome mới (~1–2 s) rồi trỏ nguồn vào đúng cửa sổ đó; OBS đang thu Desktop Audio thì không thu tiếng cửa sổ (tránh đôi tiếng). `server/src/services/liveChrome.ts`. Đã thử với OBS 33.0.3 trên máy dev (bấm 2 lần, Chrome thường cùng tiêu đề).
- [x] **Điện thoại làm camera:** thêm điện thoại = thêm nguồn `Điện thoại N (camera)` (**đang ẩn**) vào cảnh đang phát, không tạo cảnh "Điện thoại N" nữa (cảnh kiểu cũ giữ tới khi xoá điện thoại). "Đang lên sóng" = nguồn đó đang hiện. Nút nguồn ghi Chưa gửi hình / Mạng yếu / Ngừng kết nối. "Nguồn trong cảnh" có thêm ở tab Phòng phát.
- [x] **Xem trước OBS khi chưa phát** (trước nằm ở "Để sau"): khung Xem live / Đang lên sóng hiện ảnh cảnh đang chọn ~1 hình/giây, nhãn "XEM TRƯỚC · CHƯA PHÁT" (`GET /api/obs/preview`).
- [x] **Màn chờ trên TV:** khung "Xem thử" (đúng component màn chờ của TV) + "Đổi ảnh nền" / "Dùng nền mặc định" (`/api/standby-image`, ảnh thu nhỏ trên trình duyệt, lưu `data/standby/`).
- [x] **Bản nhẹ 480p** (`live-low`, runOnDemand): điện thoại xem bản nhẹ, máy mạng yếu 8 giây tự chuyển; đã thử MediaMTX thật: 854×480 ~30 hình/giây có tiếng, ~36% 1 nhân CPU, không ai xem thì tự tắt.
- [x] **Test lời tự động qua HDMI:** ảnh slide mẫu kiểu PowerPoint/FreeShow (chữ Kinh Thánh 1925 + câu tự viết, nền tự vẽ) → đọc chữ, nhận đổi slide, phân loại, ghép 2 dòng.
- [ ] Thử ở nhà thờ: điện thoại thật làm camera (nguồn hiện trong cảnh, bấm chiếu, xoá), nút Chrome với YouTube thật (tiếng, khung không đen), TV xem màn chờ có ảnh nền, điện thoại xem bản nhẹ (thẻ ghi "· Bản nhẹ"), CPU máy chính khi có bản nhẹ + OBS cùng chạy.

### T23. 22/12 chiều (Daniel chốt qua hộp câu hỏi, push `dev` + `main`)
- [x] **Bỏ tab Phòng phát** (máy tính + điện thoại, điện thoại còn 4 tab): nút loa ở góc thẻ Xem live (điện thoại: cạnh "Đang chiếu") mở bảng "Âm thanh" (nghe trên máy này + bàn âm thanh); dòng "Chuyển cảnh [Mờ dần] [Cắt ngay]" dưới nút cảnh; [Điện thoại làm camera] cạnh [Mở Chrome cho live]. Xoá `StudioView`, `MobileStudioTab`, `SceneGrid` và phần chụp ảnh nhỏ các cảnh (`studio:thumbs`).
- [x] **Sửa lỗi OBS không nhận hình điện thoại** (máy dev 22/12: nguồn của "Điện thoại 1" thêm bằng bản 21/12 nằm trong cảnh riêng, cảnh đó bị xoá trong OBS nên mất nguồn; server chỉ thêm lại khi OBS nối lại): điện thoại vừa bắt đầu gửi hình → máy tự thêm nguồn (ẩn) vào cảnh đang phát nếu chưa có (`liveCameras.syncObs`).
- [x] **Mỗi buổi live bắt đầu sạch** ("xoá hẳn điện thoại"): Tắt hệ thống live xoá danh sách điện thoại + gỡ nguồn `Điện thoại N (camera)`, cảnh kiểu cũ, `Chrome cho live` trong OBS; lúc tắt mà OBS đã đóng / máy tắt ngang thì lần bật sau gỡ (`services/sessionCleanup.ts`).
- [x] **Lớp Lời bài hát bị xoá trong OBS giữa buổi** (bug phát hiện thêm, Daniel chọn Fix luôn): tự thêm lại vào cảnh đó (`obsOverlay` nghe `SceneItemRemoved`/`InputRemoved`).
- [x] Câu hướng dẫn HDMI: thêm "ô Device chọn card thu, không chọn webcam; Image Slide Show không nhận hình HDMI".
- [x] **Lớp / cảnh phụ HDMI bị xoá trong OBS giữa buổi** (bug phát hiện thêm, Daniel chọn fix): tự dựng lại (`services/obsHdmiWatch.ts` → `hdmiService.refreshObs`, gom loạt sự kiện 300 ms).
- [x] **Thứ tự cột phải giữ như cũ** (Link → Thiết bị trình chiếu → Thiết bị xem live → FB/YT): QA thấy laptop 1366×768 phải cuộn mới thấy Thiết bị xem live; đã thử đưa thẻ lên dưới Link (b201569) rồi Daniel đổi lại, chấp nhận phải cuộn (ghi trong design-system).
- [ ] Thử với OBS thật: điện thoại gửi hình → nút "Điện thoại N (camera)" hiện trong Nguồn trong cảnh, bấm chiếu có hình; Tắt hệ thống → OBS không còn nguồn điện thoại / Chrome cho live; xoá lớp Lời bài hát / lớp `_HDMI …` trong OBS → tự có lại.

### T36. Giảm độ trễ link xem từ xa (Daniel yêu cầu 24/12, đợt 1 xong tối 24/12)

**Đo ngày 24/12** (đang phát thật, trình phát cùng cấu hình với trang `/xem`, tính từ lúc hình tới máy chủ hình tới lúc chiếu):

| Độ nét | Trễ ở máy chính | Vì sao |
|---|---|---|
| 480p (`live-xa`) | 7–8,3 giây (4 lần) | Đoạn hình 2 giây (`-g 60`) nhưng MediaMTX khai `TARGETDURATION:3`; hls.js đứng sau 2 × 3 = 6 giây, cộng đoạn đang ghi dở |
| 1080p (`live-aac`) | ~3,5 giây (1 lần) | Cùng cách tính nhưng lần đo đó khai 2 giây |

Cộng thêm ~0,2 giây chuyển đổi và ~0,5 giây đường hầm. Người xem thấy trễ **~8–9 giây (480p)**, **~4–5 giây (1080p)**. Lỡ khựng 1 lần là trễ thêm và không tự bắt kịp lại, vì `maxLiveSyncPlaybackRate` đang là 1.

**Đợt 1: rút ngắn đoạn hình** (xong tối 24/12; đo bằng Edge + MediaMTX riêng, 40 giây mỗi cấu hình, không khựng lần nào: 1080p 5,3 → 3,9 giây, qua mạng kiểu 4G 5,8 → 4,1, 480p kiểu mới 2,4)
- [x] `mediamtx.yml`: `live-xa` và `live-xa-720` đổi `-g 60` → `-g 30` (đoạn 1 giây). Không đụng `live-aac`, `hlsVariant`, `hlsSegmentDuration` vì TV LG đang dùng chung.
- [x] `remoteHlsDriver` có cấu hình riêng: `liveSyncDuration: 3` (chọn 3 thay vì 2,5: chỉ chậm hơn 0,5 giây mà ít khựng hơn) (tính bằng giây, không phụ thuộc `TARGETDURATION`), `liveMaxLatencyDuration: 8`, `maxLiveSyncPlaybackRate: 1.1` (tụt lại thì phát nhanh hơn chút để bắt kịp). Driver của TV giữ `LIVE_SYNC_SEGMENTS`.
- [x] Trang `/xem`: sửa comment "chậm hơn nhà thờ khoảng 10 giây" theo số đo mới.
- [ ] Tuỳ chọn, hỏi Daniel trước: OBS Keyframe Interval 2 s → 1 s để 1080p **và TV LG** cũng nhanh hơn. Phải thử lại TV LG, Facebook, YouTube.

**Đợt 2: gửi hình liên tục qua WebSocket** (KHÔNG LÀM NỮA: khuya 24/12 chọn nối thẳng bằng WebRTC, xem T37) (chỉ làm nếu ~3–4 giây vẫn chậm, mục tiêu ~1–1,5 giây, chưa đo)
- [ ] Thử trước: WebSocket có đi qua link `trycloudflare.com` ổn định 10 phút không (tài liệu Cloudflare tra 24/12 không ghi rõ). Không được thì dừng ở đợt 1.
- [ ] Server: đường `/xem-ws/<mã người xem>` **chỉ ở server riêng của link từ xa** (`remotePublicApp`), chỉ gửi hình, kiểm `canWatch`, cho thoát là đóng ngay. 1 ffmpeg `-c copy` ra fMP4 cho mỗi độ nét, chia cho tối đa 5 người. Người mạng yếu thì bỏ hình cũ, nhảy tới khung chính kế tiếp.
- [ ] Web: driver MSE (iPhone dùng `ManagedMediaSource`, iOS 17.1+), giữ đệm ~0,8 giây, tụt quá 2 giây thì nhảy về hiện tại. Lỗi hoặc máy không hỗ trợ thì tự quay về HLS của đợt 1.
- [ ] Daniel duyệt sửa luật mục 3 của `mandatory-rules.md`: thêm đường này vào danh sách được phép. `/ws` điều khiển vẫn cấm.

**Không chọn:** ~~WebRTC qua internet~~ (khuya 24/12 làm được mà không phải mở cổng router: lời mời đi qua đường hầm, hình đi thẳng nhờ STUN; Daniel đã duyệt sửa luật). HLS trễ thấp (LL-HLS) vì `hlsVariant` dùng chung cho mọi TV, dễ làm TV đời cũ mất hình.

**Kiểm xong khi:**
- [ ] Đo lại 480p / 720p / 1080p, mỗi mức mở 3 lần, bằng MediaMTX riêng ở cổng khác (không đo nặng khi đang phát: 24/12 đo nặng thì OBS hụt 21% khung hình đúng lúc đó).
- [ ] Fold 4 chạy 5G và 1 iPhone thật xem 5 phút, khựng tối đa 1 lần, tiếng khớp hình. Vỗ tay trước camera để đo bằng mắt.
- [x] 50 người xem 1080p cùng lúc (giả lập ngay trên máy, tối 24/12): 200 Mbps, server tốn 38% của 1 nhân CPU, 168 MB RAM, tải 1 đoạn 10–29 ms, không lỗi. Chưa thử qua đường hầm thật.
- [ ] TV LG, TV TCL xem link trong nhà vẫn như cũ.

### T37. Sửa sau đêm lễ (Daniel báo tối 24/12, chốt qua hộp câu hỏi)

- [x] **Cửa sổ trình chiếu to quá khung OBS:** lớp tự động không khoá, phủ kín và nằm trên cùng nên dễ bị kéo trúng, mà phần mềm chỉ đặt vị trí 1 lần. `services/obsPin.ts` đặt lại vừa khung + khoá mỗi lần OBS vừa nối / đổi danh sách cảnh.
- [x] **Cửa sổ nhỏ sát cả 4 góc** (cách mép 1,2%), chữ chạy trên TV đi ngang qua cửa sổ góc trên.
- [x] **Bỏ đọc chữ trên hình (OCR):** Lời tự động luôn lấy chữ qua mạng nội bộ. Ô "Hình HDMI trong OBS" chỉ hiện khi Cửa sổ nhỏ / Toàn màn hình. Gỡ code, ảnh mẫu, 2 thư viện tesseract (~50 MB).
- [x] **Bỏ nút "Ẩn slide này"** và API của nó.
- [x] **Note** cuối thẻ ở cả 2 kiểu + đổi tên file thành `/live-powerpoint.cmd` (link cũ vẫn chạy).
- [x] **Xem từ xa:** 50 người, mặc định 1080p, nút Duyệt người xem [Tắt] [Bật], mặc định Tắt.
- [x] **TV đứng hình mà tiếng vẫn chạy** (TV TCL): phát hiện sau 8 giây, nối lại; lần 2 thì đổi sang HLS. TV yếu mãi ở bản nhẹ thì sang HLS 480p. Nhận ra TV giả làm điện thoại nhờ không có cảm ứng.
- [x] **Mở từ thư mục code toàn gặp bản cũ** (Daniel báo 24/12): biểu tượng chỉ đưa cửa sổ đang mở lên và không ai dựng lại `web/dist`; biểu tượng Desktop máy dev thì trỏ vào bản cài thử `C:\LiveStream`. `lib/ban-moi.ps1`: máy ở nhánh khác `main`, code mới hơn thì bấm biểu tượng là tự dựng + bật lại (28 giây). Máy nhà thờ không đổi.
- [x] **Xem từ xa bị giật** (Daniel thử 4G và cùng wifi khuya 24/12). Nguyên nhân: đợt 1 của T36 để dự trữ quá ít (đứng sau 3 giây, phát nhanh để bắt kịp) trong khi đoạn hình dài tới 2,67 giây; hình đi vòng Hồng Kông (106 ms mỗi lượt hỏi). Sửa: **nối thẳng bằng WebRTC** + đường dự phòng HLS đứng sau 5 giây. Thay cho đợt 2 của T36.
- [x] **OBS máy dev nén bằng card NVIDIA** thay CPU (Daniel duyệt): máy bận không còn làm hình gốc giật, đoạn hình đều đúng 2 giây.
- [x] Thẻ Xem live: 2 câu chữ rút gọn + link điều khiển bằng điện thoại. Sửa lại 25/12: chỉ dòng link là Note in nghiêng, câu trên chữ thường.
- [x] **Tự cho OBS nén bằng card NVIDIA** lúc bật hệ thống (Daniel chốt 25/12): `lib/obs-nen-hinh.ps1`, chỉ đổi khi đang nén bằng CPU và công cụ của OBS nói card làm được; có sao lưu, tắt bằng `.env` `OBS_NVENC=0`. Thử 8 tình huống trên bản sao cài đặt.
- [x] Nhận ra hình đứng trên cả TV có Chrome dưới 80 (tên bộ đếm cũ).
- [ ] TV LG thật (HLS) và TV TCL thật xem hình nén bằng card NVIDIA, mỗi TV 10 phút.
- [ ] **Thử nối thẳng bằng 4G thật** (Fold 4 và 1 iPhone, 5 phút): danh sách phải ghi "Nối thẳng"; ghi lại nhà mạng nào không nối được.
- [ ] Thử OBS thật: kéo lệch lớp Lời bài hát rồi bấm lại biểu tượng Live Nhà Thờ → lớp tự về vừa khung, có hình ổ khoá.
- [ ] TV TCL thật: danh sách ghi "TV TCL" hoặc "Smart TV"; xem 30 phút.
- [ ] Đo mạng tải lên của nhà thờ. 1080p cần ~3,7 Mbps mỗi người.

### T38. Một máy vừa chiếu slide vừa phát live (Daniel yêu cầu + chốt qua hộp câu hỏi 25/12)
- [x] Kiểu nhận slide thứ 3 **Máy này**, giữ nguyên Dây HDMI và Mạng nội bộ. Máy chiếu là màn hình thứ 2 (Extend), OBS lấy thẳng hình màn hình đó, chỉ hiện khi đang trình chiếu.
- [x] Đọc PowerPoint ngay trên máy chính (`scripts/doc-powerpoint.ps1` chạy ẩn, chỉ khi chọn Máy này); FreeShow ở 127.0.0.1 tự thấy trong 5 giây.
- [x] Nút Trước / Sau trên máy tính và điện thoại. Thử với PowerPoint thật + OBS 33.0.3 (bản sao riêng): bấm tới lúc đổi slide 30–66 ms, bắt đầu / thoát chiếu thì hình hiện / ẩn ~10 ms sau khi biết.
- [ ] Thử FreeShow thật: bật API (Settings → Connection) rồi bấm Trước / Sau; tắt cửa sổ xuất của FreeShow giữa chừng xem có lộ màn hình nền không.
- [ ] Thử với máy chiếu thật ở nhà thờ.

### T39. Zoom, giao diện tối, TV trễ dồn (Daniel yêu cầu + chốt qua hộp câu hỏi 25/12)
- [x] Xem live trên điện thoại: phóng to thả tay vẫn giữ, cả khung dọc lẫn toàn màn hình, cả người xem từ xa.
- [x] Zoom gần / xa từng nguồn trên sóng: − + và mũi tên dời chỗ nhìn.
- [x] Giao diện tối: nút mặt trăng cạnh ☰.
- [x] Đo trễ dồn khi nghẽn mạng (luồng thử, nghẽn 7 giây × 3): WebRTC tự về gần 0; HLS (TV LG, TV mạng yếu) chậm thêm 6,6 giây và giữ mãi → nay tự nhảy về, còn chậm hơn lúc đầu ~2,3 giây. Mỗi dòng thiết bị ghi đang trễ mấy giây + nút Về hiện tại.
- [ ] Thử điện thoại thật (Android + iPhone): phóng to, Toàn màn hình.
- [ ] Thử TV LG thật: độ trễ hiện đúng, bấm Về hiện tại.

### T40. Máy này theo đúng máy chiếu, tựa đề hết lộn xộn, trễ theo ms (Daniel yêu cầu + chốt qua hộp câu hỏi tối 25/12)
- [x] Máy này: tắt PowerPoint chuyển sang FreeShow mà live không hiện. Nguyên nhân: FreeShow đang chiếu video nền không có chữ, phần mềm chỉ hỏi "có slide chữ không". Nay hình / video nền, lớp phủ đều tính là đang chiếu; FreeShow trống thì trả lại hình camera.
- [x] Mở cả hai: hỏi Windows cửa sổ trình chiếu nào nằm trên cùng ở màn hình máy chiếu (`scripts/lib/man-hinh-chieu.ps1`), lấy đúng cái đó cho hình, Lời tự động và nút Trước / Sau. Đang chiếu mà cửa sổ không nằm ở máy chiếu thì ẩn (không lộ màn hình nền) + nhắc cách mở.
- [x] Tựa đề: nhận từng dòng là thể loại / đơn ca, song ca… / người hát / tên bài bằng từ khoá (`shared/titleWords.ts`, thêm từ ở đó), cỡ chữ to nhất trên slide, tên bài FreeShow, họ tên người Việt (`shared/titleParts.ts`); luôn xếp tên bài to + 1 dòng phụ. Đối chiếu 308 slide thật: không slide nào đang đúng bị đổi.
- [x] Thiết bị xem live: số trễ ms có màu của từng máy + nút Tất cả về hiện tại (chỉ máy trễ từ 1 giây).
- [ ] Thử với PowerPoint + FreeShow thật cùng mở (lúc làm máy đang phát nên chỉ đọc thử, chưa bấm chiếu).
- [ ] Laptop dùng Live PowerPoint: tải lại file để có dấu hiệu cỡ chữ (file cũ vẫn chạy, chỉ thiếu dấu hiệu này).

### T41. Hình nhà thờ ở thanh dưới, chiếu slide bằng 1 màn hình, thêm ảnh / video (Daniel yêu cầu 26/12)
- [x] Cửa sổ mở / cập nhật / cài đặt: thanh dưới của Windows hiện logo nhà thờ thay hình PowerShell. Đã thử 2 cửa sổ thật (có và không có file .ico cạnh bên).
- [x] Máy này khi chỉ có 1 màn hình (không cắm HDMI, hoặc Nhân bản): Cửa sổ nhỏ và Toàn màn hình vẫn lên live. Daniel chọn quay thẳng cửa sổ đang chiếu, "test kĩ đừng để cho đứng hoặc đen". Thử với OBS riêng + PowerPoint thật + FreeShow 1.6.8 thật: bị che 100% vẫn chạy đều; thu nhỏ thì máy tự cho hiện lại, mất hình 0–0,06 giây; bấm chiếu tới lúc lên live khoảng 0,5 giây.
- [x] Sửa kèm: slide có hiệu ứng lặp mãi làm PowerPoint trả lời chậm tới 3,4 giây, phần mềm không biết đang chiếu. Nay nhìn cửa sổ ở luồng riêng, có lợi cho cả kiểu 2 màn hình.
- [x] Thẻ Xem live + điện thoại: nút thứ 3 [Ảnh / video], hết video đứng ở hình cuối, giữ file cho buổi sau (Daniel chốt). Đổi qua lại 32 lần không loé đen.
- [ ] Daniel thử trên máy nhà thờ: PowerPoint và FreeShow với 1 màn hình; máy chiếu để kiểu Nhân bản.
- [ ] Thử gửi ảnh, video từ điện thoại thật (iPhone, Android), gồm video quay dọc.

### T42. FreeShow chiếu được ngay khi máy chỉ có 1 màn hình (Daniel yêu cầu 26/12)
- [x] Nguyên nhân live không có slide FreeShow: cửa sổ chiếu nằm ở chỗ máy chiếu đã rút (ngoài màn hình), phần mềm bỏ sót. Nay vẫn lấy hình, đo với OBS riêng: chạy đều, không đứng, không đen.
- [x] Nút [Chỉnh giúp FreeShow] (Daniel chọn): FreeShow báo "Could not show output window on current display" thì bấm 1 lần, từ đó bấm Present là chiếu luôn, slide chỉ lên live, không che màn hình. Note trên thẻ ghi rõ đổi gì, ở đâu trong FreeShow. Thử với FreeShow 1.6.8 thật, hồ sơ tạm.
- [x] Câu báo chưa bật API đổi theo chữ của Daniel, phần "Cách setting" nhỏ, in nghiêng.
- [x] Tên ảnh / video dài không dấu cách: hết tràn đè lên nút zoom, xuống tối đa 2 dòng (máy tính, điện thoại).
- [ ] Daniel thử trên FreeShow của mình; cắm lại máy chiếu xem slide có tự ra máy chiếu không (chưa thử được vì máy dev đang có 1 màn hình).

### T43. Bảng slide + chọn bài ngay trong thẻ Thiết bị trình chiếu (Daniel yêu cầu 26/12)
- [x] Kiểu Máy này: xem hết slide của bài đang mở (PowerPoint: ảnh, FreeShow: chữ), bấm slide nào chiếu slide đó, chọn bài khác, Bắt đầu / Dừng chiếu; có cả trên điện thoại. Daniel chọn mức "Slide + chọn bài" (không đưa kho media vào) và duyệt giao diện.
- [x] Máy 1 màn hình: bấm chiếu PowerPoint từ thẻ thì cửa sổ chiếu tự nằm phía sau, không che Live Nhà Thờ.
- [x] Thử với PowerPoint thật + FreeShow 1.6.8 thật (hồ sơ tạm) + OBS riêng: đổi slide PowerPoint 0,16 giây, FreeShow chiếu đúng bài đúng slide, OBS vẫn có hình khi bị che.
- [ ] Daniel thử với bài thật; thử khi có máy chiếu (PowerPoint và FreeShow đổi qua lại trên máy chiếu).

### T44. Bảng slide nằm ngang hình Xem live, tận dụng hết bề ngang màn hình (Daniel yêu cầu 26/12)
- [x] Thẻ Thiết bị trình chiếu lên đầu cột phải (Link xem live xuống dưới), xếp gọn: "Nhận slide qua" và "Vị trí · Cỡ" thành ô chọn; câu báo + nút Chỉnh giúp FreeShow + Note xuống cuối thẻ. Khung slide từ thấp hơn hình khoảng 890 px còn khoảng 50 px.
- [x] Màn hình điều khiển trải gần hết bề ngang; kéo thanh dọc giữa 2 cột để chia to nhỏ (bấm đúp về mặc định); nút − + đổi cỡ slide; máy tự nhớ. Daniel duyệt mẫu có thanh kéo.
- [x] Gỡ hẳn Xoá nền xanh lá ở cả 3 kiểu nhận slide (Daniel chốt). OBS còn bộ lọc cũ thì phần mềm tự gỡ.
- [x] Ảnh slide PowerPoint nét hơn (400 → 800 px) để phóng to không mờ.
- [ ] Daniel thử trên máy thật.

### T45. Ảnh / video chiếu luôn + nút gỡ, ô link mới, Chỉnh giúp FreeShow bật luôn API (Daniel yêu cầu 26/12)
- [x] Thêm ảnh / video hoặc bấm Thêm lại: chưa phát sóng thì chiếu luôn; đang phát thì để ẩn, thông báo có nút [Chiếu ngay] (Daniel chốt).
- [x] Nút ✕ ở cuối hàng ảnh / video, gỡ được cả khi đang chiếu (máy chiếu lại nguồn trước). Mục Đã dùng có nút [Xoá]: lần sau không gợi ý nữa.
- [x] Thẻ Link xem live: link nằm trong ô có biểu tượng sao chép, link dự phòng 1 dòng.
- [x] Nút Chỉnh giúp FreeShow bật cả API, nằm gọn trong khung "FreeShow chưa cho chuyển slide"; đã ở ngoài màn hình rồi thì thôi không bắt chỉnh lại.
- [x] Thử với FreeShow 1.6.8 thật (hồ sơ tạm: API mở sau 7,4 giây) và OBS 33.0.3 thật (bản riêng: không có khung hình đen).
- [ ] Daniel thử trên máy thật.

### T46. Phím ← → qua slide, viết lại 2 hướng dẫn, đưa lên main (Daniel yêu cầu 26/12)
- [x] Bỏ 2 nút Trước / Sau dưới bảng slide; phím ← → trên bàn phím qua slide (đang gõ chữ, kéo thanh, mở hộp thoại thì phím giữ việc cũ). Thử với PowerPoint thật: 0,7–1,7 giây.
- [x] Hướng dẫn sử dụng: "5 việc mỗi buổi lễ" lên đầu, các việc khác khi cần mới đọc. Hướng dẫn cài đặt: phần A bắt buộc, phần B chỉ làm nếu có.
- [x] Mỗi bước 1 câu ngắn + ảnh khoanh đỏ có số. PDF dựng thẳng từ .md (`docs/pdf/_nguon/md-html.mjs`), mục lục có số trang.
- [x] Chạy lại từng bước từ máy trống. Chỗ hướng dẫn cũ thiếu / sai đã sửa: OBS hỏi đổi sang Opus phải bấm Yes; hộp Add Source mới của OBS 33; tên menu tiếng Việt của OBS (Thiết đặt, Hủy, Đồng ý…); hộp Welcome + Skip của FreeShow. Bước thừa đã bỏ: mục Video / Audio / Advanced của OBS, tạo layout Stage.
- [x] Đưa `dev` lên `main`.
- [ ] Thử trên 1 máy Windows mới tinh thật.
- [ ] Máy nhà thờ cập nhật bản mới.

### T47. Nhật ký không quá nặng (Daniel yêu cầu + chốt qua hộp câu hỏi 26/12)
- [x] Thư mục `logs/` quá 20 MB thì mỗi lần bật hệ thống tự xoá phần cũ, còn khoảng 10 MB mới nhất (`scripts/lib/don-nhat-ky.ps1`). Thử với file giả 27 MB trên PowerShell 5.1: còn 10 MB, không vỡ chữ tiếng Việt, file đang bị khoá thì bỏ qua.
- [x] Theo dõi từ xa đã tự ngừng từ 0 giờ 26/12, để tắt tới khi Daniel yêu cầu.
- [x] Tách CLAUDE.md: chi tiết từng tính năng sang `.claude/rules/`.
- [ ] Bật lại hệ thống thật bằng biểu tượng 1 lần.

### T48. Đổi bài PowerPoint không lộ màn hình nền (Daniel yêu cầu 27/12)
- [x] Kiểu "Máy này", 2 màn hình: chọn bài khác rồi bấm chiếu thì bài cũ giữ nguyên trên máy chiếu, bài mới mở và vẽ ở phía sau rồi cắt thẳng sang (`Start-Show` trong `scripts/lib/bang-slide.ps1`, `Cover` trong `man-hinh-chieu.ps1`). Trước đó thoát bài cũ trước: lộ màn hình nền 0,23 giây rồi đen 0,17 giây.
- [x] Đo trên PowerPoint thật + máy chiếu HDMI của Daniel, 10 bài đang mở, chụp liên tục màn HDMI: 5/5 lần đổi bài không còn màn hình nền hay đen. Từ lúc bấm tới lúc sang bài mới 1,4–1,9 giây (nhảy thẳng tới slide giữa bài: 2,5 giây).
- [x] Sửa lỗi của bản đầu (95db37f): gọi thẳng hàm thì chạy, nhưng trong phần mềm thật bấm đổi bài bị báo lỗi, vì luồng nói chuyện với PowerPoint không có hàm `Get-TopProjector`. Chuyển thành `[LiveProjector]::Cover/Uncover`. Đo lại qua API của nút bấm (`POST /api/lyrics/deck/show`): 3/3 lần sạch, sang bài mới sau khoảng 1,6–2,5 giây.
- [x] Bấm biểu tượng lúc phần mềm đang chạy mà OBS đã tắt: tự mở lại OBS (`scripts/lib/mo-obs.ps1`), khung Xem live thấy lại slide. Trước đó chỉ mở lại cửa sổ điều khiển (gặp 16 giờ 59 ngày 27/12). Bật hệ thống từ đầu thì vẫn tự mở OBS như cũ.
- [x] Máy dev: sửa script đọc PowerPoint rồi bấm biểu tượng thì tự khởi động lại (`$ServerSources` trong `ban-moi.ps1`), trước đó vẫn chạy bản cũ.
- [ ] Daniel đổi bài thử trên màn hình điều khiển.
- [ ] Thử khi FreeShow và PowerPoint cùng mở, và khi máy chỉ có 1 màn hình (code giữ cách cũ là không che, chỉ đổi thứ tự mở / thoát).

### T49. Hình xem trước chớp đen mỗi 5 giây ở kiểu "Máy này" (Daniel báo 27/12)
- [x] Nguyên nhân: mỗi 5 giây `localSlides.watch` hỏi OBS danh sách màn hình (`GetInputPropertiesListPropertyItems` của nguồn quay màn hình) để biết máy chiếu vừa cắm / rút. Hỏi câu này là OBS quay lại màn hình từ đầu, hình đen 1 khung (đo: hỏi 6 lần thì 5 lần đen). Lớp slide nằm trong cảnh đang phát nên TV và Facebook / YouTube cũng dính, từ lúc có kiểu "Máy này" (25/12).
- [x] Sửa: hỏi đều bằng `obsScreen.layout()` (`GetInputSettings` + `GetMonitorList`, không gây đen), cách xếp màn hình đổi mới hỏi danh sách. Đo lại lúc chuyển slide và đổi bài: 4 hình đen → 0 hình trong ~20 giây; slide đứng yên 40 giây cũng 0.
- [x] Đã loại trừ: OBS (30 hình/giây, không hụt khung), trình duyệt (vẽ kịp từng hình).
- [ ] Rút rồi cắm lại dây máy chiếu lúc đang chiếu: slide tự lên lại trong khoảng 5 giây (mới có test tự động, chưa rút dây thật).

### T50. Loa + tua trên hàng nguồn, xem trước không cần OBS, nền máy chiếu, bố cục (Daniel yêu cầu + chốt qua hộp câu hỏi 29/12)
- [x] Nút loa trên hàng video và điện thoại làm camera, mới thêm thì tắt tiếng; bấm mở bảng nhỏ. Thanh thời gian kéo để tua. Dùng y như nhau khi chưa mở OBS và khi có OBS.
- [x] Công tắc "Tự mở OBS khi bật phần mềm" (Cài đặt, mặc định Bật). Tắt thì khung Xem live tự vẽ slide PowerPoint / chữ FreeShow, tắt slide thì hiện ảnh / video đang chọn. [MỞ OBS VÀ PHÁT] có [Huỷ]. Đo thật: bấm tới lúc lên sóng 9,9 giây, video chạy tiếp đúng chỗ, giữ tiếng đang bật.
- [x] Tắt slide thì máy chiếu hiện ảnh / video đang chọn. Thử thật với PowerPoint + màn hình thứ 2: chiếu, đổi bài, thoát đều không lộ màn hình nền. Đang live camera: vào slide không loé hình nền, thoát slide có 1 khung (32 ms) hình nền trước khi về camera.
- [x] Bố cục: các thẻ dưới trải hết ngang, hết trống bên phải; laptop nhỏ xếp 2 cột.
- [x] Sửa kèm: video vừa thêm có lúc đứng im trong OBS (lệnh dừng tới cùng nhịp với lệnh hiện).
- [ ] Thử FreeShow thật (bản này mới thử PowerPoint); điện thoại làm camera thật có gửi tiếng; rút / cắm dây máy chiếu lúc đang hiện nền.
- [ ] Hướng dẫn sử dụng + PDF: ảnh chụp màn hình cũ khác bố cục mới, chưa làm lại.

### T51. Thẻ Xem live gọn, camera, thư mục PowerPoint / FreeShow, đổi bài mượt (Daniel yêu cầu + chốt qua hộp câu hỏi 29/12)
- [x] Thẻ Xem live nhỏ gọn trên máy tính: mỗi nguồn 1 hàng, video 2 hàng mỏng. Điện thoại giữ nút to.
- [x] Video mới thêm tự lặp, tắt thì nhớ riêng từng video. Thanh thời gian hết giật: đo 12 giây trên video thật, 0 lần lui, 0 lần nhảy.
- [x] Nút [Camera]: thêm camera USB / card thu (đo 0,57 giây có hình), bật / tắt, gỡ.
- [x] PowerPoint lấy bài từ thư mục, mặc định `Documents\Powerpoint`, đổi thì nhớ; không cần mở PowerPoint. Ảnh slide chụp sẵn lúc rảnh.
- [x] Đổi bài mờ dần, giữ hiệu ứng chữ; bài đã chiếu giữ sẵn tới khi tắt. Đo trên 10 file Thánh ca thật + màn hình 2: bài mới 0,6–1 giây (trước 1,4–2,5), quay lại 0,2–0,4 giây, 0 khung đen.
- [x] FreeShow (chỉ kiểu Máy này): tab Media, Âm thanh, thanh nhạc nhỏ, 3 thư mục đổi riêng.
- [x] Sửa kèm (Daniel duyệt): cửa sổ FreeShow nằm ở máy chiếu thì nó chiếu ngược về màn hình chính; giờ tự dời cửa sổ đó.
- [ ] Đổi thư mục **bài hát** của FreeShow: mới có test tự động, chưa làm trên FreeShow thật (đóng FreeShow, chép dữ liệu).
- [ ] Card thu HDMI thật, 2 camera cùng lúc; máy 1 màn hình; máy nhà thờ (máy yếu hơn).
- [ ] Hướng dẫn sử dụng + PDF: ảnh và bước mở PowerPoint chưa viết lại.

### T52. Đổi bài hết khựng, máy chiếu theo nút Lời tự động, chiếu bài FreeShow không cần mở FreeShow (Daniel yêu cầu + chốt qua hộp câu hỏi 29/12)

**Daniel chốt:**
- PowerPoint: lúc chưa chiếu thì **mở sẵn mọi bài** trong thư mục (~37 MB RAM / bài), bấm khoảng 0,2 giây là bắt đầu đổi.
- FreeShow **đang tắt** thì phần mềm tự đọc file bài hát rồi tự chiếu (bài hát, media, âm thanh). FreeShow **đang mở** thì chiếu qua FreeShow như cũ. Nút [PowerPoint] [FreeShow] lúc nào cũng có.
- **Chưa mở OBS:** máy chiếu giống hệt khung Xem live. Tắt = chỉ ảnh / video · Lời tự động = ảnh / video + lời · Cửa sổ nhỏ = ảnh / video + slide nhỏ · Toàn màn hình = slide. Dừng chiếu thì còn ảnh / video.
- **Đang mở OBS:** chỉ [Lời tự động] làm máy chiếu đổi (ảnh / video + lời, không còn slide gốc); 3 nút kia máy chiếu vẫn là slide gốc.
- Bỏ mục "Khi tắt slide, máy chiếu hiện" và các dòng xám bên dưới.

**Checklist:**
- [x] **Gốc của giật lag: video nền 4K kiểu AV1**, card GTX 1660 Ti không giải mã được nên CPU gánh: OBS 40% cả máy, mỗi cửa sổ Edge thêm 40–55%. Phần mềm tự làm bản nhẹ Full HD ở phía sau (Daniel chốt; video 30 giây mất 36 giây), đang phát thì không làm. OBS còn 3–7%.
- [x] Khung Xem live không còn bắt video tua về đúng chỗ mỗi 2 giây (video nặng thì càng tua càng chậm, CPU 100%).
- [x] Thanh thời gian chạy bằng bộ ghép hình của trình duyệt: đo 40 giây qua khúc lặp, 4.802 khung hình, 0 lần đứng, 0 lần nhảy.
- [x] Mở sẵn mọi bài PowerPoint lúc chưa chiếu + bỏ các câu hỏi thừa lúc bấm. Đo trên 10 file thật: bấm xong 0,07–0,2 giây là bắt đầu đổi (trước 0,7–1,4), 0 khung đen. Máy còn dưới 1,5 GB RAM thì không mở sẵn.
- [x] Đọc file `.show`, tự vẽ slide FreeShow. So với FreeShow 1.6.8 thật 6 slide: khớp từng dòng; bài dùng phông chưa cài thì khác phông.
- [x] Cửa sổ máy chiếu theo bảng quy tắc ở trên, hiện / ẩn mờ dần. Thử đủ 4 nút, có và không có OBS, PowerPoint và FreeShow.
- [x] Media (4 video thật) + âm thanh khi FreeShow tắt. Âm thanh mới thử bằng file im lặng.
- [x] Giao diện: 2 nút luôn có, thêm [Chiếu bài này], bỏ mục "Khi tắt slide, máy chiếu hiện" và câu xám bên dưới.
- [x] Sửa kèm: phần mềm bị tắt ngang (bấm lại biểu tượng để cập nhật) thì các bài PowerPoint mở ngầm không được đóng, dồn tới 53 bài / 3 GB RAM và PowerPoint kẹt lại; ảnh nền đè lên cửa sổ FreeShow.
- [ ] Máy nhà thờ, máy 1 màn hình, điện thoại thật; đổi thư mục **bài hát** FreeShow; bài FreeShow có hợp âm, chữ tự co giãn, mẫu (template) riêng.

### T53. Máy chiếu giống khung Xem live, hết nhấp nháy khi đổi bài, chỉnh được nền FreeShow (Daniel yêu cầu + chốt qua hộp câu hỏi 29/12)

- [x] Nút chọn PowerPoint / FreeShow gom vào 1 bảng nhỏ; Bài hát / Media / Âm thanh vẫn ở ngoài.
- [x] Đang mở OBS + Cửa sổ nhỏ: máy chiếu y hệt khung Xem live, kể cả camera (Daniel chọn).
- [x] Nhấp nháy khi đổi bài PowerPoint: slide mới nhảy lên trước tấm che, và tấm che bỏ đi khi slide mới chưa vẽ xong. Đo cùng 1 chuỗi đổi bài: 38 khung hình chớp → 0.
- [x] Đổi bài FreeShow rồi không chỉnh được nền: 4 bài ghi nền ở `D:\video loop` không còn file, nền hỏng đó vẫn thắng nền chọn ở tab Media. Giờ file không còn thì bỏ qua, bấm Media luôn thắng.
- [ ] Daniel nhìn máy chiếu thật, thử với camera.

### T54. Hết nhấp nháy khi vừa cắm HDMI vừa live, tự nhận biết cắm / rút HDMI (Daniel báo 29/12)

- [x] Nhấp nháy khi đổi bài: tấm che không nạp được từ T53 và slide nhảy lên trên gương. Đo với PowerPoint thật, 16 lần đổi bài: 5 lần đè → 0.
- [x] Rút HDMI lúc đang live, khung Xem live đứng hình: tấm hình cũ đè lên video.
- [x] Tự nhận biết cắm / rút: rút thì slide xuống dưới màn hình điều khiển, live vẫn đủ slide ở cả 3 kiểu; cắm lại thì slide về máy chiếu.
- [x] Test bắt lỗi script Windows không nạp được.
- [ ] Daniel nhìn máy chiếu thật, rút / cắm dây thật (mới thử bằng lệnh đổi màn hình của Windows, chỉ với PowerPoint, chưa thử FreeShow).

### T55. Slide toàn màn hình: camera / video hiện ở cửa sổ nhỏ (Daniel yêu cầu + chốt qua hộp câu hỏi 30/12)
- [x] Hàng [Tắt] [Bật] + góc + cỡ dưới khung Xem live, chỉ có khi slide toàn màn hình; lần nào cũng bắt đầu ở Tắt. Có cả trên điện thoại.
- [x] Bấm nguồn khác thì cửa sổ nhỏ đổi theo; giữ zoom, xoay, tiếng. Slide thôi toàn màn hình thì hình tự to lại.
- [x] Máy chiếu hiện giống hệt khung Xem live (kiểu Máy này).
- [ ] Daniel thử với camera thật, FreeShow, dây HDMI (mới thử với PowerPoint + video, OBS bản thử riêng).

### T56. Đổi bài PowerPoint hết loé, hiện phần trăm chuẩn bị, phần mềm tự về màn hình chính, cửa sổ nhỏ sát góc (Daniel yêu cầu + chốt qua hộp câu hỏi 30/12)
- [x] Đổi bài bị loé lại slide của lần đổi trước: tấm che hiện ra trước khi vẽ hình mới. Đo trên hình live, có bật cửa sổ nhỏ: 8/8 lần đổi bị loé → 0/8.
- [x] Vòng xoay + phần trăm lúc mở sẵn các bài; bấm bài chưa xong thì chờ rồi tự chiếu. Đang chiếu, đang phát vẫn mở nốt các bài còn lại lúc slide đứng yên.
- [x] Lỡ kéo phần mềm sang máy chiếu lúc đang chiếu: thả ra hoặc bấm taskbar là về màn hình chính.
- [x] Cửa sổ nhỏ của camera / ảnh không phải 16:9: ôm sát hình, sát góc.
- [ ] Daniel thử với FreeShow đang mở, camera thật, máy nhà thờ (máy yếu hơn).

### T57. Hết giật khi đổi PowerPoint ↔ FreeShow, phần trăm tải của FreeShow, hết chớp cửa sổ đen, công cụ đo giật (Daniel yêu cầu + chốt qua hộp câu hỏi 31/12)
- [x] Đổi PowerPoint ↔ FreeShow: hai hình tan vào nhau, không còn khung đen hay lộ camera. Đo trên hình live: giật 11/12 → 0/12; chưa mở OBS và FreeShow đang mở cũng 0.
- [x] Lỗi thấy thêm lúc đo: bật lại phần mềm khi đang có slide thì bài PowerPoint cũ kẹt trên máy chiếu và live đen.
- [x] Bài hát, Media, Âm thanh của FreeShow có vòng xoay + phần trăm như PowerPoint.
- [x] Mở phần mềm, cập nhật: không còn cửa sổ đen. Bộ cài chớp 1 lần.
- [x] `scripts/do-giat.mjs` + luật tự đo sau mỗi lần sửa phần hình (mandatory-rules mục 9).
- [x] Màn hình điều khiển nhấp nháy mỗi 5 giây (dòng phần trăm FreeShow loé lên đẩy 3 khung bên phải nhảy) và co giãn khi đổi PowerPoint / FreeShow (Daniel gửi video 31/12).
- [ ] Daniel thử với camera thật, máy nhà thờ (máy yếu hơn), bài hát có video nền.

### T58. Thanh thời gian video giật lùi, tự giảm video nặng theo cấu hình máy (Daniel yêu cầu 31/12)
- [x] Nguyên nhân: video 4K AV1 card GTX 1660 Ti không giải mã được; thêm video lúc đang phát thì phần mềm không dùng bản nhẹ có sẵn. Đo thật: OBS chạy chậm ~3 giây sau 12 giây, CPU 52% → hết chậm, 11%.
- [x] Thanh thời gian không lùi nữa kể cả khi máy đuối (0 lần lùi ở cả 4 tình huống: không OBS, OBS chưa phát, đang phát, đang phát với file 4K gốc).
- [x] Xem card, CPU, RAM để chọn mức giảm (Full HD / 720p); nút Bật / Tắt trong Cài đặt. Đổi file thì video chạy tiếp đúng chỗ.
- [x] Hướng dẫn cài đặt + sử dụng + PDF cập nhật theo giao diện mới.
- [ ] Lỗi có sẵn, thấy lúc đo, chưa sửa (chờ Daniel duyệt): OBS mở mà chưa phát, đổi PowerPoint → FreeShow thì máy chiếu trễ 2,5 giây rồi cắt ngang (3/5 lần, bản cũ cũng vậy).
- [ ] Lỗi có sẵn, chưa sửa: chưa mở OBS mà có video nền, đổi bài PowerPoint thì video nền đứng ~0,25 giây (tấm che là ảnh tĩnh).
- [ ] Video 4K **mới** thêm lúc đang phát vẫn chiếu file gốc tới hết buổi (làm bản nhẹ lúc phát dễ gây giật).
- [ ] Thử trên máy nhà thờ, mức 720p trên máy yếu thật.

### T59. OBS treo / chưa cài, chiếu PowerPoint nhẹ máy, sức máy chính, nút gọn (Daniel yêu cầu 1/1/2027)
- [x] Laptop 1 màn hình: slide không còn đè màn hình chính, dù OBS mở, tắt hay treo. Nguyên nhân: phần mềm chỉ biết số màn hình nhờ hỏi OBS.
- [x] Nhận đúng 4 tình trạng OBS (chưa cài, tắt, sẵn sàng, treo) + nút [Mở lại OBS]. Thử bằng cách tạm ngưng OBS: báo sau ~16 giây, nút bấm vẫn dưới 25 ms, mở lại xong sau ~7 giây.
- [x] Chiếu PowerPoint bằng ảnh ("Nhẹ máy"), PowerPoint tự đóng khi chuẩn bị xong. Mặc định Tự động theo sức máy, chọn được ở thẻ và Cài đặt. Nhận ra game.
- [x] Nút "Máy: Tốt" trên đầu: CPU, card, RAM, phần mềm nặng nhất, [Chiếu nhẹ cho buổi này].
- [x] Nút gọn cho laptop, Dừng chiếu màu đỏ, 3 công tắc gạt trong Cài đặt.
- [x] Sửa lỗi có sẵn: PowerPoint bị tắt ngang thì bấm chiếu lần nào cũng lỗi.
- [x] Đo giật: đang phát 0 lần ở cả 2 kiểu (kèm cửa sổ nhỏ camera); OBS mở chưa phát 0 lần; nhận slide qua Dây HDMI và Mạng nội bộ đúng ở cả lúc phát lẫn chưa phát.
- [x] Nút Kiểu chiếu gọn vào cuối hàng cách hiện, ẩn khi xem FreeShow. Máy 1 màn hình đổi Nhẹ máy → Đủ hiệu ứng không còn đứng mãi ở "50% · xong 0/10 bài" (phần mềm chờ mở sẵn bài, việc máy 1 màn hình không làm được).
- [x] Cài đặt: công tắc và ô chọn lưu ngay khi gạt. Trước đó phải kéo xuống bấm LƯU, đóng hộp là mất nên "Tự mở OBS" tắt rồi vẫn bật lại; 4 mục đầu đều bị.
- [x] Slide kiểu Nhẹ máy mờ dần 0,5 giây như FreeShow; bấm qua slide dồn dập không còn tối một nhịp.
- [x] Đo lại giật, đang phát, máy 1 màn hình, Nhẹ máy: 0/6 (PowerPoint), 0/6 (PowerPoint ↔ FreeShow).
- [ ] Đo lại giật trên máy chiếu thật (cần màn hình thứ hai), và lúc bật cửa sổ nhỏ của camera.
- [ ] Chưa mở OBS, đổi PowerPoint → FreeShow ở kiểu Đủ hiệu ứng: thỉnh thoảng giật (4/26 lần đổi; bản cũ 1/20). Chưa sửa.
- [ ] Thử trên laptop của Daniel (1 màn hình, máy yếu thật), file game thật, nút [Mở PowerPoint] rồi F5.
- [ ] Ảnh trong 2 hướng dẫn + PDF còn theo giao diện cũ.

### T60. Logo thập tự đỏ, mặc định Nhẹ máy, nhớ lựa chọn của thẻ trình chiếu (Daniel yêu cầu 2/1/2027)
- [x] Thập tự giá trên nóc to, dày, đỏ tươi, viền trắng: logo trong phần mềm, biểu tượng tab, Desktop / taskbar (`.ico` có bản vẽ riêng cho cỡ 16–32 px).
- [x] Kiểu chiếu mặc định Nhẹ máy cho mọi máy; ai đã tự chọn kiểu khác thì giữ nguyên.
- [x] Mở lại như lần trước: PowerPoint / FreeShow / Bầu cử, tab FreeShow, bài đang chọn. Cách hiện, vị trí, cỡ, nguồn nhận slide, cỡ slide đã nhớ từ trước. Chỉ chọn sẵn, không tự chiếu.

### T61. Bầu cử (Daniel yêu cầu 2/1/2027)
- [x] Mục thứ 3 trong nút chọn PowerPoint / FreeShow. Bấm tên +1, [−] trừ, [✕] xoá tên, Hoàn tác / Ctrl+Z nhiều bước (kể cả lỡ xoá tên). Trên bảng bấm, tên giữ nguyên chỗ.
- [x] Máy chiếu + live: bảng xếp hạng có thanh, trượt khi đổi hạng, cộng nền xanh, trừ nền đỏ, xoá thì mờ dần; không có nút. 8 người mỗi cột, tối đa 4 cột.
- [x] Cần bầu mấy người, số lá phiếu (phần trăm, quá bán), [Kết thúc kiểm phiếu] mới tô sáng; bằng phiếu ở vạch cuối thì khung vàng, không tự chọn.
- [x] Lưu nhiều cuộc bầu, xuất Excel.
- [x] Đợt 2 (Daniel chốt 2/1): Ctrl + N mở thẻ điền tên ở cuối bảng bấm, Enter lưu; [Thêm tên ▾] chọn từng người / nhiều người một lần; sửa tên tại chỗ giữ phiếu; nhắc trùng tên; Ctrl + Y làm lại; bảng trên hình nền trắng, thanh xanh dương.
- [ ] Thử trên hệ thống thật (máy chiếu, OBS đang phát) + đo giật `do-giat.mjs`: chưa làm, cần bật lại hệ thống.

### T62. Tạo và chỉnh slide nhanh (Daniel chốt 2/1/2027, chưa làm)
- [ ] Nút [+] cạnh ô chọn bài → hộp "Tạo slide nhanh": dán lời bên trái, xem trước bên phải, dòng trống = slide mới, chọn FreeShow / PowerPoint (mặc định theo mục đang mở), [Huỷ] [Lưu] [Lưu và chỉnh chi tiết].
- [ ] Lưu vào thư mục đang dùng (Documents\Powerpoint hoặc thư mục đã đổi; FreeShow: `Shows` của nó). Trùng tên thì thêm số, không ghi đè. Báo đã lưu ở đâu + [Mở thư mục].
- [ ] Màn chỉnh: danh sách slide bên trái, slide to bên phải, thanh công cụ ở trên. Phông tiếng Việt, cỡ, màu, đậm, nghiêng, gạch chân, căn trái / giữa / phải, tách mỗi dòng thành 1 khung, áp dụng cho tất cả slide, Ctrl+Z.
- [ ] Khung chữ: màu nền chỉnh được độ trong suốt (thấy nền phía sau), viền trắng quanh khung.
- [ ] Nền slide: màu, ảnh, video có sẵn; viền chữ, bóng chữ, lớp tối.
- [ ] Tự chia 2 / 4 dòng mỗi slide, chữ tự co vừa khung, nhận Câu / Điệp khúc, lặp lại điệp khúc.
- [ ] Mẫu: Thánh ca, Kinh Thánh, Thông báo, Tựa đề; lưu kiểu riêng, tự dùng lại.
- [ ] Slide: kéo đổi thứ tự, nhân đôi, xoá, gộp / tách, CHỮ HOA / thường, tìm và thay.
- [ ] Sửa được cả bài có sẵn. Sửa xong thì hỏi: tạo file mới hay lưu vào file hiện tại (lưu vào file hiện tại thì tự sao lưu bản gốc trước).

### T63. Bản máy Mac đầy đủ (Daniel chốt 2/1/2027, làm sau T62)
- [ ] Hiện chưa chạy: điều khiển PowerPoint, máy chiếu, camera, cài đặt đều là PowerShell của Windows. Mac vẫn mở link để xem / điều khiển được.
- [ ] Thử phần cài đặt + khởi động bằng máy Mac của GitHub Actions. Camera, máy chiếu, PowerPoint, độ mượt: Daniel mượn 1 máy Mac chip M. Trước đó ghi rõ là bản thử.
- [ ] Ghi cấu hình Mac ở: README, HUONG-DAN-CAI-DAT + PDF, Cài đặt, bảng Sức máy chính. Dự kiến từ chip M1, RAM 16 GB; chưa đo nên chưa ghi cho người dùng. Không dùng máy ảo macOS trên PC (giấy phép Apple, không đo được gì).

## Để sau (không làm trước 24/12 trừ khi dư thời gian hoặc anh yêu cầu)
- **Đổi mã PIN trên web** (lưu hash vào `data/settings.json`, ưu tiên hơn `.env` và mặc định).
- ~~Xem trước OBS khi chưa phát (`GetSourceScreenshot`).~~ Đã làm 22/12 theo yêu cầu (T22).
- ~~Mã QR cho link xem live (điện thoại quét).~~ Đã làm 19/12 theo yêu cầu (T16).

## Rủi ro & dự phòng

| Rủi ro | Cách xử lý |
|---|---|
| Router các tầng khác dải / client isolation | Kiểm ở T2; AP mode / tắt isolation |
| Smart TV thiếu WebRTC/Opus | Tự rớt HLS AAC (~5s); vẫn lỗi → laptop + HDMI |
| TV mở trước khi máy chính bật hệ thống | Hướng dẫn bật máy chính + PHÁT SÓNG trước; máy xem đã mở link thì bấm F5 (tải lại trang) |
| Người vận hành lỡ tắt OBS | Trang có [Mở OBS]; server chạy ẩn không có cửa sổ để lỡ đóng |
| Cập nhật hỏng ngay trước lễ | Chỉ cập nhật khi bấm; từ chối khi đang phát; `main` chỉ nhận bản đã duyệt; `--ff-only` |
| Repo công khai + PIN 4 số ghi cứng | Hash chỉ che mắt người không biết code; rủi ro thấp vì cần ở trong wifi; muốn chắc thì ghi PIN khác vào `.env` |
| Lộ stream key / mật khẩu OBS | Nằm trong `.env` (gitignore); kiểm `git grep` trước mỗi push |
| winget thiếu trên máy nhà thờ | Script in link cài tay; tài liệu có bước dự phòng |
| Wifi ngoài trời yếu / máy chính yếu | Laptop cắm dây / AP phụ; NVENC/QuickSync, 720p |
| Quá nhiều người xem LAN (~3.5 Mbps/máy) | Chỉ đưa link cho TV/máy cần thiết; giáo dân xem FB/YT |
| Wifi đông người: router hết IP để cấp, sóng nghẽn | Giữ chỗ IP cho thiết bị live; wifi khách giới hạn tốc độ + lease ngắn; TV cắm dây khi có thể |
| Internet nhà thờ yếu/mất lúc đông người | TV nội bộ không bị ảnh hưởng; trang báo "Internet: Chậm/Mất"; 4G dự phòng cho máy chính (`uu-tien-4g.ps1`) |
| Tiếng lệch hình / vọng | OBS Sync Offset; khung Xem live mặc định tắt tiếng |
| Push về điện thoại không tới (lỗi đã biết trên Windows) | Dự phòng hook ntfy (cần anh đồng ý) |
| Web lỗi phút chót | `http://<IP>:8889/live` → HDMI |
| Windows Update tự khởi động lại | Tạm dừng update (runbook) |

## Kiểm tra (verification)

1. `npm run build` + `npm test` pass (protocol, detectDevice, controlLock với PIN giả/hash/.env, tickerService, restreamService, obsService với client giả).
2. T1: 3 trang chạy bằng mock; nút [Sao chép] chạy trên máy dev và trên điện thoại qua `http://<IP>:5173`; `qa-tester` chụp ảnh, không lỗi console → anh duyệt UI.
3. `start-all.ps1` + `test-stream.ps1`: TV thấy test pattern + 440Hz; `?mode=hls` chạy; tắt/bật → màn chờ → tự phát lại; khung Xem live hiện đúng hình; "Thiết bị xem live" chỉ liệt kê máy đang xem; link xem live trên trang đúng IP LAN.
4. OBS: Bắt đầu/Dừng/đổi cảnh từ web; tắt OBS → [Mở OBS] hoạt động.
5. Chữ chạy đúng số lần rồi biến mất; khoá điều khiển + Tắt hệ thống đúng kịch bản T7.
6. YouTube Studio nhận luồng; mất nguồn → tự hồi phục.
7. `Cai-dat.cmd` trên máy sạch chạy trọn; không bấm PHÁT SÓNG thì `tasklist` không có node/mediamtx; máy xem chỉ cần mở link + bấm XEM LIVE là có hình và tiếng, không cài gì; `Cap-nhat.cmd` từ chối khi đang phát.
8. Thông báo: sau khi anh bật `/config` + `/remote-control`, gửi thử 1 PushNotification và anh xác nhận nhận được trên điện thoại.
9. Tại nhà thờ: `/kiem-tra` mọi TV; vỗ tay trước camera so với TV < 1s; chạy liên tục ≥2 giờ (20/12, 23/12); người không biết code tự vận hành theo HUONG-DAN-SU-DUNG.
10. Lúc đông người (Chúa nhật 20/12):
    - TV các tầng không giật, thiết bị live vẫn tự vào mạng.
    - Speedtest upload trên máy chính ≥5 Mbps; nếu không đạt thì thử `uu-tien-4g.ps1 on`, FB/YT chạy qua 4G trong khi TV vẫn xem qua LAN.
    - Rút internet → trang báo "Internet: Mất", TV vẫn xem bình thường.
