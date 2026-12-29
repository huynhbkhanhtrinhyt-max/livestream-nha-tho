import { useState, type ReactNode } from 'react'

interface Layer {
  id: string
  content: ReactNode
}

/** Đổi `id` thì hình mới hiện dần đè lên hình cũ, xong thì bỏ hình cũ: đổi slide không bao giờ thấy nền trống ở giữa. */
export function Fading({ id, children, ms = 500 }: { id: string; children: ReactNode; ms?: number }) {
  const [old, setOld] = useState<Layer | null>(null)
  const [shown, setShown] = useState<Layer>({ id, content: children })
  if (shown.id !== id) {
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
      <div key={id} className="animate-in fade-in absolute inset-0" style={{ animationDuration: `${ms}ms` }}>
        {children}
      </div>
    </>
  )
}
