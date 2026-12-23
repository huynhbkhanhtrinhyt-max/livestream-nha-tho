// Trang điều khiển còn nhận được số liệu từ máy chính không. Máy chính gửi mỗi 2 giây, nên im lâu là phần mềm đã chết hoặc mất
// mạng: phải báo, không thì màn hình cứ đếm "ĐANG PHÁT SÓNG" bằng số liệu cũ (sửa 24/12).

/** Lỡ hơn 3 nhịp liền mới báo (wifi chập chờn 1–2 nhịp thì thôi). */
export const DASHBOARD_LOST_MS = 7_000

export const isLinkLost = (lastAt: number, now: number): boolean => now - lastAt >= DASHBOARD_LOST_MS
