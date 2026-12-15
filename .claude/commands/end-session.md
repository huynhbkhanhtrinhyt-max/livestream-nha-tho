---
description: Tổng kết session, ghi nhật ký tiến độ, tick checklist kế hoạch, rồi (hỏi trước) commit + push nhánh dev
disable-model-invocation: true
---

Daniel sắp đóng session. Trước khi kết thúc, cập nhật hồ sơ tiến độ rồi đề nghị đẩy code lên GitHub.

## Các bước

1. Đọc lại **toàn bộ** conversation hiện tại (không chỉ vài tin nhắn cuối) để tổng hợp đủ những gì đã xảy ra.
2. Đọc `.claude/progress-log.md` (Read `limit: 60`), xem entry mới nhất để giữ giọng văn nhất quán và tránh lặp thông tin.
3. Soạn entry mới bằng tiếng Việt, ngày dạng `YYYY-MM-DD`:

   ```
   ### YYYY-MM-DD — <tiêu đề ngắn gọn tóm tắt session>

   **Đã hoàn thành:**
   - ...

   **Trạng thái hiện tại từng phần:**
   - ...

   **Bước tiếp theo (session sau nên làm gì):**
   - ...

   **Quyết định quan trọng & lý do:**
   - ...
   ```

   Chỉ ghi điều **thật sự xảy ra hoặc được quyết định trong session này**. Không chép lại nội dung đã có trong `.claude/rules/`. Session có sửa rule hoặc `CLAUDE.md` thì ghi việc đó và lý do vào "Quyết định quan trọng". **Không ghi PIN thật** (repo công khai).
4. Dùng Edit chèn entry ngay **bên dưới** dòng `<!-- /end-session chèn entry mới ngay bên dưới dòng này -->`, để entry mới nhất luôn ở trên cùng. Quá 3 entry thì xoá entry cũ nhất (git vẫn giữ lịch sử).
5. Tick các task đã xong trong checklist ở đầu `docs/KE-HOACH-TRIEN-KHAI.md` (`- [ ]` → `- [x]`). Task làm dở thì giữ `[ ]`, thêm ghi chú ngắn "(đang làm: …)".
6. Session có đổi cách làm việc ổn định (lệnh, cổng, quy ước) thì cập nhật `CLAUDE.md` hoặc rule tương ứng cho khớp.
7. **Commit + push: hỏi Daniel trước.**
   1. `git status --short` để xem thay đổi. Không có gì thì nói "không có gì để commit" và bỏ qua bước này.
   2. **Kiểm bí mật** theo `.claude/rules/mandatory-rules.md` mục 4: `.env`, `logs/`, `data/` không được xuất hiện, và lệnh `git grep` tìm stream key/mật khẩu/PIN phải rỗng. Có vấn đề thì **dừng, không commit**, báo Daniel.
   3. Hiện cho Daniel danh sách file sẽ commit + message dự kiến, rồi **hỏi xác nhận** ("Commit và push lên nhánh dev nhé?").
   4. Daniel đồng ý thì: phải đang ở nhánh `dev` (đang ở `main` hay nhánh khác thì dừng, hỏi Daniel) → `git add -A` → `git commit`. Message tiếng Việt: dòng đầu là tiêu đề entry nhật ký, thân liệt kê ý chính, kết thúc bằng dòng attribution theo system-reminder. Không dùng `--no-verify`, không `--amend`.
   5. `git push origin dev`. Không bao giờ `--force`. Bị từ chối vì remote có commit mới thì `git pull --rebase` rồi push lại. Có conflict thì dừng, báo file nào xung đột.
   6. **Không merge vào `main`.** `main` chỉ nhận khi Daniel duyệt bản ổn định cho máy nhà thờ.
8. In tóm tắt ngắn cho Daniel: vài dòng của entry vừa ghi, task đã tick, kết quả push (nhánh + mã commit ngắn, hoặc lý do chưa push).
