// Cỡ nút của thẻ Xem live (Daniel chốt 29/12 "nhỏ lại và gọn hơn"): máy tính dùng chuột (`desk:`, khai báo ở index.css) thì nhỏ gọn, điện thoại và máy
// tính bảng giữ nút to cho dễ chạm.

/** Nút vuông trong hàng nguồn: loa, − +, xoay, bật / tắt camera, gỡ. */
export const TOOL = "size-11 desk:size-7 desk:[&_svg:not([class*='size-'])]:size-3.5"
/** Nút có chữ: Ảnh / video, Camera, Thêm lại… */
export const ACTION = "h-10 desk:h-8 desk:gap-1.5 desk:px-2.5 desk:text-[13px] desk:[&_svg:not([class*='size-'])]:size-3.5"
/** Tên mục: "Đang chiếu", "Nguồn trong cảnh", "Đã dùng". */
export const HEADING = 'text-sm font-semibold desk:text-[13px]'
/** Dòng phụ xám. */
export const SMALL_NOTE = 'text-[13px] leading-snug text-muted-foreground italic desk:text-xs'
/** Nút gỡ ✕, rê chuột thì đỏ. */
export const REMOVE = 'text-muted-foreground hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950 dark:hover:text-red-300'
