import { useCallback, useEffect, useRef, useState } from 'react'
import type { OverlayDisplay } from '@shared/protocol'
import { cn } from '@/lib/utils'
import { ShowSlideView } from './ShowSlideView'
import { slideFrame } from './slideFrame'

type ShowDisplay = Extract<OverlayDisplay, { kind: 'show' }>

/** Nền (video) chưa có hình thì chờ tối đa chừng này rồi cứ hiện. Máy chủ chờ lâu hơn số này mới bỏ slide PowerPoint phía sau (OWN_COVER_MS). */
const READY_MS = 1_200
/**
 * Vẽ sẵn bài hát lúc còn gần như trong suốt rồi mới hiện dần. Trong suốt hẳn (opacity 0) thì trình duyệt không vẽ gì, để tới lúc hiện mới vẽ chữ + bóng đổ: khựng
 * mất gần hết 0,3 giây mờ dần, hình cắt ngang (đo trên hình live 31/12).
 */
const PAINT_MS = 150
const HIDDEN = 0.002
/** Thôi chiếu: giữ bài hát tới khi OBS bật lại hình máy chiếu phía sau, không thì lộ camera / màn đen 1–2 khung (đo 31/12). */
const LEAVE_MS = 400

interface Props {
  display: ShowDisplay | null
  /** Hiện ngay, không mờ dần: cửa sổ máy chiếu đang trong suốt, chính cửa sổ sẽ mờ dần. */
  instant?: boolean
  /** Bài đã phủ kín, không còn thấy gì phía sau. */
  onCovered?: () => void
}

/**
 * Bài FreeShow phần mềm tự chiếu, hiện dần đè lên hình đang có và mờ dần đi khi thôi chiếu (Daniel báo 31/12: chuyển PowerPoint sang FreeShow bị giật). Đổi slide
 * trong bài do `ShowSlideView` lo.
 */
export function ShowLayer({ display, instant = false, onCovered }: Props) {
  const [held, setHeld] = useState(display)
  const [ready, setReady] = useState(false)
  if (display && display !== held) setHeld(display)
  const leaving = display === null
  const mounted = held !== null

  useEffect(() => {
    if (!mounted) return
    const timer = setTimeout(() => setReady(true), READY_MS)
    return () => clearTimeout(timer)
  }, [mounted])

  useEffect(() => {
    if (!mounted || !leaving) return
    const timer = setTimeout(() => {
      setHeld(null)
      setReady(false)
    }, LEAVE_MS + 500)
    return () => clearTimeout(timer)
  }, [mounted, leaving])

  // Vẽ xong 2 khung hình rồi mới báo: lúc đó cửa sổ máy chiếu hiện lên là thấy đúng bài.
  useEffect(() => {
    if (!ready || leaving || !instant || !onCovered) return
    let drawn = requestAnimationFrame(() => (drawn = requestAnimationFrame(onCovered)))
    return () => cancelAnimationFrame(drawn)
  }, [ready, leaving, instant, onCovered])

  const painting = useRef<ReturnType<typeof setTimeout>>(undefined)
  const show = useCallback(() => {
    clearTimeout(painting.current)
    painting.current = setTimeout(() => setReady(true), PAINT_MS)
  }, [])
  useEffect(() => () => clearTimeout(painting.current), [])
  if (!held) return null
  const visible = ready && !leaving
  return (
    <div
      className={cn('absolute inset-0 ease-in-out will-change-[opacity]', (!instant || leaving) && 'transition-opacity duration-450')}
      style={{ opacity: visible ? 1 : leaving ? 0 : HIDDEN, transitionDelay: leaving ? `${LEAVE_MS}ms` : undefined }}
      onTransitionEnd={(event) => event.target === event.currentTarget && visible && onCovered?.()}
    >
      <ShowSlideView slide={held.slide} id={held.key} className={cn(slideFrame(held), 'aspect-video')} onReady={show} />
    </div>
  )
}
