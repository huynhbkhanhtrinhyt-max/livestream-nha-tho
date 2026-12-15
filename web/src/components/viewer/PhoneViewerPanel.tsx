import type { ReactNode } from 'react'
import { Maximize, Pencil, Volume2, VolumeX } from 'lucide-react'
import type { PlaybackMode, PlayerState } from '@shared/protocol'
import type { PlayerStats } from '@/lib/player/types'
import { cn } from '@/lib/utils'
import { QuickCheck } from './QuickCheck'

const phoneButton =
  'inline-flex h-12 items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 text-[15px] font-semibold whitespace-nowrap text-white active:bg-white/20 [&_svg]:size-5 [&_svg]:shrink-0'

function PhoneButton({ onClick, className, children }: { onClick: () => void; className?: string; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cn(phoneButton, className)}>
      {children}
    </button>
  )
}

interface Props {
  view: PlayerState
  mode: PlaybackMode
  stats: PlayerStats | null
  muted: boolean
  onToggleMute: () => void
  onFullscreen: () => void
  onRename: () => void
}

/** Phần dưới khung hình khi xem trên điện thoại dọc (Daniel chọn 15/12): nút + Kiểm tra nhanh + đổi tên. */
export function PhoneViewerPanel({ view, mode, stats, muted, onToggleMute, onFullscreen, onRename }: Props) {
  return (
    <div className="flex flex-1 flex-col gap-4 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="grid grid-cols-2 gap-3">
        <PhoneButton onClick={onToggleMute}>
          {muted ? <VolumeX /> : <Volume2 />} {muted ? 'Bật tiếng' : 'Tắt tiếng'}
        </PhoneButton>
        <PhoneButton onClick={onFullscreen}>
          <Maximize /> Toàn màn hình
        </PhoneButton>
      </div>
      <QuickCheck view={view} mode={mode} stats={stats} />
      <p className="text-center text-sm text-zinc-500">Xoay ngang điện thoại để xem to như TV.</p>
      <PhoneButton onClick={onRename} className="bg-transparent text-zinc-300 ring-1 ring-white/15">
        <Pencil /> Đổi tên máy
      </PhoneButton>
    </div>
  )
}
