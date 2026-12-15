import { useState } from 'react'
import { Play } from 'lucide-react'
import { BrandIcon } from '@/components/BrandIcon'
import { APP_NAME } from '@/config'
import { useArrowNav } from '@/hooks/useArrowNav'
import { DEVICE_NAME_MAX } from '@/hooks/useTvSelection'
import { cn } from '@/lib/utils'
import { tvButton, tvFocus, tvPrimary } from './tvStyles'

interface Props {
  defaultName: string
  onStart: (name: string) => void
}

/**
 * Màn hình vào xem (mọi máy dùng chung 1 link): nhập tên thiết bị → bấm XEM LIVE.
 * Lần bấm này cũng là thao tác mà TV/trình duyệt đòi hỏi trước khi cho phát có tiếng.
 */
export function StartOverlay({ defaultName, onStart }: Props) {
  useArrowNav()
  const [name, setName] = useState(defaultName)
  const trimmed = name.trim()

  return (
    <form
      className="flex min-h-svh flex-col items-center justify-center gap-8 bg-zinc-950 p-8 text-white"
      onSubmit={(e) => {
        e.preventDefault()
        if (trimmed) onStart(trimmed)
      }}
    >
      <BrandIcon className="size-16" />
      <h1 className="text-center text-4xl font-bold text-balance sm:text-5xl">Xem {APP_NAME}</h1>
      <div className="flex w-full max-w-2xl flex-col gap-3">
        <label htmlFor="device-name" className="text-2xl text-zinc-300">
          Tên thiết bị này
        </label>
        <input
          id="device-name"
          data-nav
          autoFocus={!defaultName}
          autoComplete="off"
          maxLength={DEVICE_NAME_MAX}
          value={name}
          placeholder="Ví dụ: TV Tầng 2"
          onChange={(e) => setName(e.target.value)}
          className={cn('h-20 rounded-2xl bg-white/10 px-6 text-3xl text-white placeholder:text-zinc-500', tvFocus)}
        />
      </div>
      <button
        type="submit"
        data-nav
        autoFocus={Boolean(defaultName)}
        disabled={!trimmed}
        className={cn(
          tvButton,
          tvPrimary,
          'h-24 w-full max-w-2xl text-3xl whitespace-nowrap disabled:opacity-40 sm:h-28 sm:w-auto sm:px-16 sm:text-4xl',
        )}
      >
        <Play className="size-10 fill-white" /> XEM LIVE
      </button>
      <p className="text-center text-xl text-zinc-400">
        Máy sẽ nhớ tên cho lần sau. Trên TV: dùng phím mũi tên và nút OK của remote.
      </p>
    </form>
  )
}
