import { Play, Star } from 'lucide-react'
import { useArrowNav } from '@/hooks/useArrowNav'
import { cn } from '@/lib/utils'
import { tvButton, tvFocus, tvPrimary } from './tvStyles'

interface Props {
  tvName: string
  onStart: () => void
  onChangeFloor: () => void
}

/** Nút "Bấm để xem": cần 1 lần bấm vì TV/trình duyệt chặn tự phát có tiếng. */
export function StartOverlay({ tvName, onStart, onChangeFloor }: Props) {
  useArrowNav()
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-8 bg-zinc-950 text-white">
      <Star className="size-16 fill-amber-400 text-amber-400" />
      <h1 className="text-5xl font-bold">Live Giáng sinh</h1>
      <p className="rounded-full bg-white/10 px-6 py-2 text-2xl">{tvName}</p>
      <button data-nav autoFocus onClick={onStart} className={cn(tvButton, tvPrimary, 'h-28 px-16 text-4xl')}>
        <Play className="size-10 fill-white" /> Bấm để xem
      </button>
      <p className="text-xl text-zinc-400">Dùng nút OK trên remote</p>
      <button
        data-nav
        onClick={onChangeFloor}
        className={cn('absolute bottom-8 left-8 rounded-lg px-3 py-2 text-xl text-zinc-400 underline', tvFocus)}
      >
        Đổi tầng
      </button>
    </div>
  )
}
