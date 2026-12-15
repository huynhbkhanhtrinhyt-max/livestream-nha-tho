import { Star } from 'lucide-react'
import { useNow } from '@/hooks/useNow'
import { formatClock } from '@/lib/format'

// Bông tuyết cố định (không random) để màn hình không nhảy mỗi lần vẽ lại.
const FLAKES = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37) % 100,
  size: 3 + (i % 4) * 2,
  duration: 9 + (i % 7) * 1.5,
  delay: -((i * 1.7) % 12),
  opacity: 0.25 + (i % 5) * 0.12,
}))

/** Màn hình chờ khi chưa phát sóng: lời chào Giáng sinh, giờ bắt đầu, đồng hồ. */
export function StandbyScreen({ text, tvName }: { text: string; tvName: string }) {
  const now = useNow(10_000)
  return (
    <div
      className="absolute inset-0 z-10 overflow-hidden text-white"
      style={{
        background:
          'radial-gradient(ellipse at top, #1b5e20 0%, transparent 60%), radial-gradient(ellipse at bottom, #7f1d1d 0%, transparent 55%), #0b0f14',
      }}
    >
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="absolute top-0 rounded-full bg-white"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animation: `snow-fall ${f.duration}s linear ${f.delay}s infinite`,
          }}
        />
      ))}
      <div className="relative flex h-full flex-col items-center justify-center gap-6 px-8 text-center">
        <Star className="size-20 fill-amber-400 text-amber-400" />
        <h1 className="text-6xl font-extrabold">Mừng Chúa Giáng Sinh</h1>
        <p className="max-w-4xl text-3xl text-zinc-200">{text || 'Chương trình sắp bắt đầu'}</p>
        <p className="mt-4 text-8xl font-bold tabular-nums">{formatClock(now)}</p>
        <p className="text-xl text-zinc-400">{tvName} · Hình sẽ tự hiện khi bắt đầu phát</p>
      </div>
    </div>
  )
}
