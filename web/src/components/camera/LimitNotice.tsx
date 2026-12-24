import { useEffect, useState } from 'react'
import { CAMERA_QUALITY_NAME, type CameraQuality } from '@shared/protocol'

const UNLOCKED_SHOW_MS = 10_000

/**
 * Báo người quay biết người vận hành vừa giảm / mở lại độ nét (Daniel chốt 24/12): không báo thì họ tưởng điện thoại bị lỗi.
 * `reduced` = mức người quay chọn đang bị hạ xuống.
 */
export function LimitNotice({ max, reduced }: { max: CameraQuality | null; reduced: boolean }) {
  const [last, setLast] = useState(max)
  const [unlocked, setUnlocked] = useState(false)
  if (last !== max) {
    setLast(max)
    setUnlocked(max === null)
  }
  useEffect(() => {
    if (!unlocked) return
    const timer = setTimeout(() => setUnlocked(false), UNLOCKED_SHOW_MS)
    return () => clearTimeout(timer)
  }, [unlocked])

  if (!max && !unlocked) return null
  const text = !max
    ? 'Người vận hành đã mở lại độ nét cao.'
    : reduced
      ? `Người vận hành đã giảm độ nét xuống ${CAMERA_QUALITY_NAME[max]} để đỡ nghẽn wifi. Bạn cứ quay tiếp bình thường.`
      : `Người vận hành đặt độ nét cao nhất là ${CAMERA_QUALITY_NAME[max]} để đỡ nghẽn wifi.`
  return (
    <p role="status" className="rounded-lg border border-sky-700 bg-sky-950 p-3 text-base text-sky-100">
      {text}
    </p>
  )
}
