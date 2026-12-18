import { useEffect, useState } from 'react'

/**
 * `true` khi `active` đã đúng liên tục từ `delayMs` trở lên. `active` tắt là về `false` ngay.
 * Dùng để chỉ báo "mất kết nối" khi việc đó kéo dài, không báo vì một nhịp chập chờn.
 */
export function useDelayedFlag(active: boolean, delayMs: number): boolean {
  const [elapsed, setElapsed] = useState(false)

  useEffect(() => {
    if (!active) return
    const id = setTimeout(() => setElapsed(true), delayMs)
    return () => {
      clearTimeout(id)
      setElapsed(false)
    }
  }, [active, delayMs])

  return active && elapsed
}

/**
 * `true` khi nguồn từng có dữ liệu (`present` đã đúng ít nhất 1 lần) rồi mất liên tục `delayMs`.
 * Nguồn xuất hiện lại thì hết báo, mất lần nữa thì đếm lại từ đầu.
 */
export function useLostAfterSeen(present: boolean, delayMs: number): boolean {
  const [seen, setSeen] = useState(false)
  if (present && !seen) setSeen(true)
  return useDelayedFlag(seen && !present, delayMs)
}
