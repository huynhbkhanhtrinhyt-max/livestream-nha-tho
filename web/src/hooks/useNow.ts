import { useEffect, useState } from 'react'

/** Thời điểm hiện tại, tự cập nhật mỗi `intervalMs` (dùng cho đồng hồ, bộ đếm thời gian phát). */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}
