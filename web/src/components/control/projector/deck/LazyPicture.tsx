import { useEffect, useRef, useState } from 'react'

/** Ảnh nhỏ trong bảng, chỉ xin khi ô đó cuộn tới (bài 100 slide không phải chụp hết một lần). Đổi ảnh thì đổi `key`. */
export function LazyPicture({ take }: { take: () => Promise<string> }) {
  const box = useRef<HTMLSpanElement>(null)
  const latest = useRef(take)
  const [picture, setPicture] = useState<string | null>(null)

  useEffect(() => {
    let gone = false
    const watcher = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return
        watcher.disconnect()
        const taken = await latest.current().catch(() => null)
        if (!gone) setPicture(taken)
      },
      { rootMargin: '120px' },
    )
    if (box.current) watcher.observe(box.current)
    return () => {
      gone = true
      watcher.disconnect()
    }
  }, [])

  return (
    <span ref={box} className="absolute inset-0 bg-zinc-200 dark:bg-zinc-700">
      {picture && <img src={picture} alt="" className="size-full object-contain" draggable={false} />}
    </span>
  )
}
