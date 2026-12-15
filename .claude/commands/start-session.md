---
description: Đọc nhật ký tiến độ + checklist kế hoạch để nắm dự án đang ở đâu trước khi nhận task mới
disable-model-invocation: true
---

Đây là đầu một session mới. **Đừng nhảy thẳng vào task.** Trước tiên làm 2 việc:

1. Đọc `.claude/progress-log.md` bằng Read với `limit: 60`. Chỉ cần entry mới nhất ở đầu file; entry cũ hơn chỉ đọc khi cần thêm bối cảnh.
2. Đọc phần **checklist tiến độ** ở đầu `docs/KE-HOACH-TRIEN-KHAI.md` bằng Read với `limit: 40` (không đọc cả file, file rất dài). Cần chi tiết task nào thì `Grep "^### T<số>"` rồi đọc đúng đoạn đó.

Sau đó trả lời Daniel bằng tiếng Việt, ngắn gọn, gồm 3 phần:

1. **Dự án đang ở đâu:** task nào đã xong (theo checklist), task nào đang dở. Nhắc số ngày còn lại tới đêm 24/12/2026.
2. **Bước tiếp theo:** lấy từ mục "Bước tiếp theo" của entry mới nhất, đối chiếu với checklist.
3. **Cần chú ý:** quyết định quan trọng gần đây có thể ảnh hưởng task sắp làm, việc đang chờ Daniel (vd link repo GitHub, duyệt UI, thông tin router), và luật cứng liên quan trong `.claude/rules/mandatory-rules.md` (repo công khai, không lộ PIN/stream key, chỉ push `dev`).

Nếu `.claude/progress-log.md` chưa có entry nào, nói rõ như vậy thay vì bịa tiến độ, rồi chỉ tóm tắt nhanh `CLAUDE.md`.

Trình bày xong thì dừng lại, chờ Daniel giao task cụ thể. Không tự làm hành động nào khác.
