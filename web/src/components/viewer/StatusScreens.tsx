import { Loader2, MonitorX, Play } from 'lucide-react'
import { cn } from '@/lib/utils'
import { tvButton, tvPrimary } from './tvStyles'

/** Trình duyệt chặn tự phát có tiếng (TV đời cũ): 1 nút to để người xem bấm OK. */
export function TapToPlay({ onPlay, compact = false }: { onPlay: () => void; compact?: boolean }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-zinc-950/70">
      <button
        type="button"
        data-nav
        autoFocus
        onClick={onPlay}
        className={cn(tvButton, tvPrimary, compact ? 'min-h-12 px-6 text-lg' : 'h-24 px-14 text-4xl')}
      >
        <Play className={cn('fill-white', compact ? 'size-6' : 'size-10')} /> Bấm để xem
      </button>
    </div>
  )
}

/** Đang kết nối / đang thử lại: lớp mờ nhẹ với vòng xoay. */
export function ConnectingOverlay({ message = 'Đang kết nối…' }: { message?: string }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-zinc-950/80 text-white">
      <Loader2 className="size-16 animate-spin text-amber-400" />
      <p className="text-3xl font-semibold">{message}</p>
    </div>
  )
}

/** TV không có cách nào xem được (không WebRTC, không HLS). */
export function UnsupportedScreen({ deviceLabel }: { deviceLabel: string }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-zinc-950 px-8 text-center text-white">
      <MonitorX className="size-20 text-red-500" />
      <h1 className="text-5xl font-bold">Thiết bị này không xem được live</h1>
      <p className="text-3xl text-zinc-300">Hãy dùng laptop và cắm dây HDMI vào TV</p>
      <p className="text-xl text-zinc-500">({deviceLabel})</p>
    </div>
  )
}
