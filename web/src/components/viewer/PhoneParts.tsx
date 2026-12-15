import { Loader2, MonitorX, Star, VolumeX } from 'lucide-react'
import type { PlayerState } from '@shared/protocol'
import { cn } from '@/lib/utils'

const STATUS_TEXT: Partial<Record<PlayerState, string>> = {
  offline: 'Chưa phát sóng',
  connecting: 'Đang kết nối…',
  error: 'Mất tín hiệu',
  unsupported: 'Không xem được',
}

/** Thanh trên cùng (điện thoại dọc): "● LIVE" khi đang phát + tên máy này. */
export function PhoneTopBar({ view, tvName }: { view: PlayerState; tvName: string }) {
  const playing = view === 'playing'
  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 px-4">
      <span className={cn('flex items-center gap-2 text-sm font-bold tracking-wide', playing ? 'text-white' : 'text-zinc-400')}>
        <span className={cn('size-2.5 rounded-full', playing ? 'animate-pulse bg-red-600' : 'bg-zinc-600')} />
        {playing ? 'LIVE' : (STATUS_TEXT[view] ?? '')}
      </span>
      <span className="truncate text-sm text-zinc-400">{tvName}</span>
    </header>
  )
}

/** Lớp phủ trong khung hình 16:9 (điện thoại dọc): bản thu nhỏ của màn chờ / đang kết nối / không xem được. */
export function PhoneStageOverlay({ view, standbyText }: { view: PlayerState; standbyText: string }) {
  if (view === 'offline') {
    return (
      <div
        className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 px-6 text-center text-white"
        style={{
          background:
            'radial-gradient(ellipse at top, #1b5e20 0%, transparent 60%), radial-gradient(ellipse at bottom, #7f1d1d 0%, transparent 55%), #0b0f14',
        }}
      >
        <Star className="mb-1 size-6 fill-amber-400 text-amber-400" />
        <p className="text-base font-bold">Chưa phát sóng</p>
        <p className="text-sm text-balance text-zinc-300">{standbyText || 'Chương trình sắp bắt đầu'}</p>
        <p className="text-xs text-zinc-400">Hình sẽ tự hiện khi bắt đầu phát</p>
      </div>
    )
  }
  if (view === 'connecting' || view === 'error') {
    return (
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-zinc-950/80 text-white">
        <Loader2 className="size-8 animate-spin text-amber-400" />
        <p className="text-base font-semibold">{view === 'error' ? 'Mất tín hiệu, đang thử lại…' : 'Đang kết nối…'}</p>
      </div>
    )
  }
  if (view === 'unsupported') {
    return (
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-zinc-950 px-6 text-center text-white">
        <MonitorX className="size-8 text-red-500" />
        <p className="text-base font-bold">Máy này không xem được live</p>
        <p className="text-sm text-zinc-400">Hãy dùng máy khác, hoặc laptop cắm dây HDMI vào TV</p>
      </div>
    )
  }
  return null
}

/** Điện thoại xoay ngang mà đang tắt tiếng: nút nhỏ ở góc để bật tiếng (TV không bao giờ thấy nút này). */
export function MuteFab({ onUnmute }: { onUnmute: () => void }) {
  return (
    <button
      type="button"
      onClick={onUnmute}
      className="absolute right-4 bottom-4 z-30 inline-flex items-center gap-2 rounded-full bg-black/60 px-4 py-2 text-base font-semibold text-white"
    >
      <VolumeX className="size-5" /> Bật tiếng
    </button>
  )
}
