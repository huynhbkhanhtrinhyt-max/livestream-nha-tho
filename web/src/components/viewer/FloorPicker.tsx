import { useState } from 'react'
import { MapPin } from 'lucide-react'
import { TV_LIST, toTvId } from '@shared/tvList'
import { useArrowNav } from '@/hooks/useArrowNav'
import type { TvSelection } from '@/hooks/useTvSelection'
import { cn } from '@/lib/utils'
import { tvButton, tvFocus, tvPrimary, tvSecondary } from './tvStyles'

/** Lần đầu mở trên một TV: chọn TV này đặt ở đâu (lưu lại cho lần sau). */
export function FloorPicker({ onPick }: { onPick: (tv: TvSelection) => void }) {
  useArrowNav()
  const [customName, setCustomName] = useState<string | null>(null)

  const submitCustom = () => {
    const name = customName?.trim()
    if (name) onPick({ id: toTvId(name), name })
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-10 bg-zinc-950 p-8 text-white">
      <div className="text-center">
        <p className="flex items-center justify-center gap-2 text-xl font-semibold text-amber-400">
          <MapPin className="size-6" /> Live Giáng sinh
        </p>
        <h1 className="mt-3 text-5xl font-bold">Màn hình này đặt ở đâu?</h1>
        <p className="mt-4 text-2xl text-zinc-400">Dùng phím mũi tên trên remote để chọn, bấm OK để xác nhận</p>
      </div>

      {customName === null ? (
        <div className="grid w-full max-w-4xl grid-cols-2 gap-5 md:grid-cols-3">
          {TV_LIST.map((tv, index) => (
            <button
              key={tv.id}
              data-nav
              autoFocus={index === 0}
              className={cn(tvButton, tvSecondary, 'h-28 text-3xl')}
              onClick={() => onPick({ id: tv.id, name: tv.name })}
            >
              {tv.name}
            </button>
          ))}
          <button data-nav className={cn(tvButton, tvSecondary, 'h-28 text-3xl')} onClick={() => setCustomName('')}>
            Khác…
          </button>
        </div>
      ) : (
        <form
          className="flex w-full max-w-2xl flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault()
            submitCustom()
          }}
        >
          <label htmlFor="tv-name" className="text-2xl text-zinc-300">
            Tên vị trí (ví dụ: Phòng thiếu nhi)
          </label>
          <input
            id="tv-name"
            data-nav
            autoFocus
            maxLength={40}
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            className={cn('h-20 rounded-2xl bg-white/10 px-6 text-3xl text-white', tvFocus)}
          />
          <div className="flex gap-4">
            <button type="submit" data-nav className={cn(tvButton, tvPrimary, 'flex-1')} disabled={!customName.trim()}>
              Lưu
            </button>
            <button type="button" data-nav className={cn(tvButton, tvSecondary)} onClick={() => setCustomName(null)}>
              Quay lại
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
