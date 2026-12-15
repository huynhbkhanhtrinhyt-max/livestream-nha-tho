import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

/** "● LIVE · Tầng 2" nhỏ ở góc dưới trái, mờ dần sau 5 giây để không che hình. */
export function LiveBadge({ tvName }: { tvName: string }) {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 5000)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div
      className={cn(
        'absolute bottom-6 left-6 z-20 flex items-center gap-3 rounded-full bg-black/50 px-5 py-2 text-xl font-semibold text-white transition-opacity duration-1000',
        !visible && 'opacity-0',
      )}
    >
      <span className="size-3 animate-pulse rounded-full bg-red-600" />
      LIVE · {tvName}
    </div>
  )
}
