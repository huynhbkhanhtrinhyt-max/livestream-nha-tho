import { BrandIcon } from '@/components/BrandIcon'
import { STANDBY_TITLE } from '@/config'
import { useNow } from '@/hooks/useNow'
import { formatClock } from '@/lib/format'
import { currentSeason } from '@/lib/season'
import { standbyBackground } from './tvStyles'

// Bông tuyết cố định (không random) để màn hình không nhảy mỗi lần vẽ lại.
const FLAKES = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37) % 100,
  size: 3 + (i % 4) * 2,
  duration: 9 + (i % 7) * 1.5,
  delay: -((i * 1.7) % 12),
  opacity: 0.25 + (i % 5) * 0.12,
}))

interface Props {
  text: string
  tvName: string
  /** Ảnh nền tải lên ở thẻ "Màn chờ trên TV" (Daniel yêu cầu 22/12); null = nền theo mùa. */
  image?: string | null
}

/** Màn hình chờ khi chưa phát sóng: lời chào, giờ bắt đầu, đồng hồ. Mùa Giáng sinh có thêm tuyết rơi. */
export function StandbyScreen({ text, tvName, image = null }: Props) {
  const now = useNow(10_000)
  const season = currentSeason()
  return (
    <div className="absolute inset-0 z-10 overflow-hidden text-white" style={{ background: standbyBackground(image, season) }}>
      {season === 'christmas' &&
        FLAKES.map((f, i) => (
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
      {/* Màn thấp (điện thoại xoay ngang, cao ≤ 480px): chữ nhỏ lại để không tràn khỏi màn hình. */}
      <div className="relative flex h-full flex-col items-center justify-center gap-6 px-8 text-center [@media(max-height:480px)]:gap-2">
        <BrandIcon className="size-32 [@media(max-height:480px)]:size-12" />
        <h1 className="text-6xl font-extrabold text-balance [@media(max-height:480px)]:text-4xl">{STANDBY_TITLE}</h1>
        <p className="max-w-4xl text-3xl text-zinc-200 [@media(max-height:480px)]:text-xl">
          {text || 'Chương trình sắp bắt đầu'}
        </p>
        <p className="mt-4 text-8xl font-bold tabular-nums [@media(max-height:480px)]:mt-0 [@media(max-height:480px)]:text-6xl">
          {formatClock(now)}
        </p>
        <p className="text-xl text-zinc-400 [@media(max-height:480px)]:text-base">{tvName} · Hình sẽ tự hiện khi bắt đầu phát</p>
      </div>
    </div>
  )
}
