// Vẽ hình xem trước OBS cho đều (Daniel yêu cầu 24/12 "luôn mượt như lúc đang phát"). OBS chạy ẩn ở khay thì Windows 11 đánh
// thức nó trễ tới ~15 ms nên ảnh tới lúc sớm lúc muộn (đo 24/12: cách nhau 27–47 ms). Giống trình phát video: chờ thêm 1 chút
// rồi vẽ đúng giờ ghi trong từng hình.

/** Trễ thêm so với hình tới sớm nhất: đủ bù lệch nhịp, mắt không nhận ra. */
export const SMOOTH_DELAY_MS = 50
/** Nhớ độ lệch của ~3 giây gần nhất. */
const KEEP = 90
/** Lệch hẳn (server bật lại, máy vừa ngủ dậy): tính lại từ đầu. */
const RESET_MS = 500

/** Trả hàm: hình có giờ `time`, tới lúc `arrivedAt` (đồng hồ của trang) thì phải vẽ lúc nào. */
export function createPlayout(): (time: number, arrivedAt: number) => number {
  let offsets: number[] = []
  return (time, arrivedAt) => {
    const offset = arrivedAt - time
    if (offsets.length > 0 && Math.abs(offset - Math.min(...offsets)) > RESET_MS) offsets = []
    offsets.push(offset)
    if (offsets.length > KEEP) offsets.shift()
    return time + Math.min(...offsets) + SMOOTH_DELAY_MS
  }
}

export interface Waiting {
  drawAt: number
}

/** Tới giờ vẽ của hình nào: lấy hình mới nhất đã đến giờ, bỏ các hình cũ hơn. `rest` = hình còn chờ. */
export function takeDue<T extends Waiting>(queue: T[], now: number): { due: T | null; skipped: T[]; rest: T[] } {
  const ready = queue.filter((item) => item.drawAt <= now).sort((a, b) => a.drawAt - b.drawAt)
  return { due: ready.at(-1) ?? null, skipped: ready.slice(0, -1), rest: queue.filter((item) => item.drawAt > now) }
}
