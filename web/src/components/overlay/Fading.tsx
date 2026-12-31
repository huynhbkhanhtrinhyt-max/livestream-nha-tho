import { useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Layer {
  id: string
  content: ReactNode
}

/** Đổi `id` thì hình mới hiện dần đè lên hình cũ, xong thì bỏ hình cũ: đổi slide không bao giờ thấy nền trống ở giữa. `appear`: hình đầu tiên cũng hiện dần. */
export function Fading({ id, children, ms = 500, appear = true }: { id: string; children: ReactNode; ms?: number; appear?: boolean }) {
  const [old, setOld] = useState<Layer | null>(null)
  const [shown, setShown] = useState<Layer>({ id, content: children })
  const [fade, setFade] = useState(appear)
  if (shown.id !== id) {
    setFade(true)
    setOld(shown)
    setShown({ id, content: children })
  }

  return (
    <>
      {old && old.id !== id && (
        <div key={old.id} className="animate-out fade-out fill-mode-forwards absolute inset-0" style={{ animationDuration: `${ms}ms` }} onAnimationEnd={(event) => event.target === event.currentTarget && setOld(null)}>
          {old.content}
        </div>
      )}
      <div key={id} className={cn('absolute inset-0', fade && 'animate-in fade-in')} style={{ animationDuration: `${ms}ms` }}>
        {children}
      </div>
    </>
  )
}
