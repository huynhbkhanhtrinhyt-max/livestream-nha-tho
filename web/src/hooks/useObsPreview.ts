import { useEffect, useRef, useState, type RefObject } from 'react'
import { createPlayout, takeDue } from '@/lib/previewPace'
import { controlService } from '@/services/serviceFactory'
import { usePageVisible } from './usePageVisible'

/** Máy yếu mở ảnh không kịp: bỏ bớt hình thay vì dồn hàng. */
const MAX_WAITING = 8
/** Đang phát mà quá chừng này không có hình nào (máy chính gửi ít nhất 1 hình/giây): coi như đường này hỏng, xem qua video. */
const SILENT_MS = 3000

/**
 * Hình lấy thẳng từ OBS cho khung Xem live, mượt và gần như không trễ (Daniel yêu cầu 24/12): máy chính đẩy ảnh cảnh đang chọn
 * theo nhịp vẽ của OBS (30 hình/giây, máy khác 15), ở đây vẽ thẳng lên canvas đúng giờ của từng hình (`lib/previewPace.ts`),
 * không qua state của React nên trang không bị vẽ lại. Chỉ nối khi `wanted` và cửa sổ đang hiện.
 * Trả `true` khi canvas đã có hình. Đang phát (`online`) mà server từ chối vì OBS hụt hình thì trả `false` tới hết buổi phát.
 */
export function useObsPreview(canvasRef: RefObject<HTMLCanvasElement | null>, wanted: boolean, online: boolean): boolean {
  const visible = usePageVisible()
  const [painted, setPainted] = useState(false)
  const [refused, setRefused] = useState(false)
  if (refused && !online) setRefused(false)
  const active = wanted && !refused
  const watching = active && visible
  // Đọc qua ref: bấm phát / dừng phát không được nối lại từ đầu (sẽ khựng hình).
  const onlineRef = useRef(online)
  useEffect(() => {
    onlineRef.current = online
  }, [online])

  useEffect(() => {
    if (!watching) return
    let queue: Array<{ drawAt: number; picture: ImageBitmap }> = []
    let opening = 0
    let raf = 0
    let cancelled = false
    let lastAt = performance.now()
    const watchdog = setInterval(() => {
      if (onlineRef.current && performance.now() - lastAt > SILENT_MS) setRefused(true)
    }, 1000)
    const playout = createPlayout()

    const draw = (now: number) => {
      const { due, skipped, rest } = takeDue(queue, now)
      queue = rest
      for (const { picture } of skipped) picture.close()
      const canvas = canvasRef.current
      if (due && canvas) {
        if (canvas.width !== due.picture.width || canvas.height !== due.picture.height) {
          canvas.width = due.picture.width
          canvas.height = due.picture.height
        }
        canvas.getContext('2d')?.drawImage(due.picture, 0, 0)
        setPainted(true)
      }
      due?.picture.close()
      raf = queue.length > 0 ? requestAnimationFrame(draw) : 0
    }

    const stop = controlService.watchObsPreview(({ time, jpeg }) => {
      lastAt = performance.now()
      const drawAt = playout(time, lastAt)
      if (opening + queue.length >= MAX_WAITING) return
      opening++
      void (async () => {
        try {
          const picture = await createImageBitmap(new Blob([jpeg], { type: 'image/jpeg' }))
          if (cancelled) return picture.close()
          queue.push({ drawAt, picture })
          if (raf === 0) raf = requestAnimationFrame(draw)
        } catch {
          // ảnh hỏng: chờ ảnh sau
        } finally {
          opening--
        }
      })()
    }, () => setRefused(true))
    return () => {
      cancelled = true
      clearInterval(watchdog)
      stop()
      cancelAnimationFrame(raf)
      for (const { picture } of queue) picture.close()
    }
  }, [canvasRef, watching])

  // Thôi xem thẳng từ OBS (bật tiếng, OBS tắt): lần sau phải có hình mới mới hiện. Thu nhỏ cửa sổ thì giữ hình cũ.
  if (!active && painted) setPainted(false)
  return active && painted
}
