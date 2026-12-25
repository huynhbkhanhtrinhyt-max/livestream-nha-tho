import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { clampZoom, distance, middle, NO_ZOOM, pinch, settleZoom, type Point, type Zoom } from '@/lib/pinchZoom'

const DOUBLE_TAP_MS = 300
/** Chạm mà ngón tay xê dịch quá chừng này (điểm ảnh) là kéo, không phải chạm. */
const TAP_MOVE = 10

/**
 * Phóng to hình live bằng tay trên điện thoại (Daniel chốt 25/12): 2 ngón để phóng, thả ra giữ nguyên; 1 ngón để xem chỗ khác khi
 * đang phóng; chạm 2 lần là về cỡ thường. Gắn thẳng vào khung `frameRef` (listener không thụ động) để chặn zoom của trình duyệt;
 * chưa phóng to thì 1 ngón vẫn cuộn trang như thường.
 */
export function usePinchZoom(frameRef: RefObject<HTMLElement | null>, enabled = true) {
  const [zoom, setZoom] = useState<Zoom>(NO_ZOOM)
  const current = useRef(zoom)
  const apply = useCallback((next: Zoom) => {
    current.current = next
    setZoom(next)
  }, [])
  const reset = useCallback(() => apply(NO_ZOOM), [apply])

  useEffect(() => {
    const frame = frameRef.current
    if (!frame || !enabled) return
    let gesture: { zoom: Zoom; points: Point[] } | null = null
    let tapStart: Point | null = null
    let lastTap = 0

    /** Vị trí các ngón, tính từ giữa khung. */
    const pointsOf = (event: TouchEvent): Point[] => {
      const box = frame.getBoundingClientRect()
      return [...event.touches].slice(0, 2).map((t) => ({ x: t.clientX - box.left - box.width / 2, y: t.clientY - box.top - box.height / 2 }))
    }
    const begin = (event: TouchEvent) => {
      const points = pointsOf(event)
      gesture = points.length > 0 ? { zoom: current.current, points } : null
      tapStart = event.touches.length === 1 ? points[0] : null
      if (points.length === 2) event.preventDefault()
    }
    const move = (event: TouchEvent) => {
      if (!gesture) return
      const points = pointsOf(event)
      if (points.length !== gesture.points.length) return begin(event)
      if (tapStart && distance(points[0], tapStart) > TAP_MOVE) tapStart = null
      const size = { width: frame.clientWidth, height: frame.clientHeight }
      const { zoom: start, points: from } = gesture
      if (points.length === 2) {
        event.preventDefault()
        apply(pinch(start, distance(points[0], points[1]) / Math.max(1, distance(from[0], from[1])), middle(from[0], from[1]), middle(points[0], points[1]), size))
      } else if (start.scale > 1) {
        event.preventDefault()
        apply(clampZoom({ scale: start.scale, x: start.x + points[0].x - from[0].x, y: start.y + points[0].y - from[0].y }, size))
      }
    }
    const end = (event: TouchEvent) => {
      // Nhấc 1 trong 2 ngón: ngón còn lại kéo tiếp từ chỗ đang đứng, hình không nhảy.
      if (event.touches.length > 0) return begin(event)
      gesture = null
      apply(settleZoom(current.current))
      if (!tapStart) return
      tapStart = null
      if (event.timeStamp - lastTap < DOUBLE_TAP_MS && current.current.scale > 1) {
        event.preventDefault()
        reset()
        lastTap = 0
      } else lastTap = event.timeStamp
    }
    // Xoay máy / vào toàn màn hình: khung đổi cỡ, kéo hình về trong khung.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => apply(clampZoom(current.current, { width: frame.clientWidth, height: frame.clientHeight })))
    observer?.observe(frame)
    // Safari tự phóng cả trang bằng sự kiện riêng.
    const block = (event: Event) => event.preventDefault()
    const active = { passive: false }
    frame.addEventListener('touchstart', begin, active)
    frame.addEventListener('touchmove', move, active)
    frame.addEventListener('touchend', end, active)
    frame.addEventListener('touchcancel', end, active)
    frame.addEventListener('gesturestart', block, active)
    return () => {
      observer?.disconnect()
      frame.removeEventListener('touchstart', begin)
      frame.removeEventListener('touchmove', move)
      frame.removeEventListener('touchend', end)
      frame.removeEventListener('touchcancel', end)
      frame.removeEventListener('gesturestart', block)
    }
  }, [frameRef, enabled, apply, reset])

  const zoomed = zoom.scale > 1
  return { zoomed, reset, style: zoomed ? { transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` } : undefined }
}
