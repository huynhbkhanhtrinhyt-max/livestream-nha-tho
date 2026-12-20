import { useState } from 'react'
import { Play } from 'lucide-react'
import { BrandIcon } from '@/components/BrandIcon'
import { APP_NAME } from '@/config'
import { useArrowNav } from '@/hooks/useArrowNav'
import { DEVICE_NAME_MAX } from '@/hooks/useTvSelection'
import { detectKind, isTvKind } from '@/lib/detectDevice'
import { cn } from '@/lib/utils'
import { tvButton, tvFocus, tvPrimary } from './tvStyles'

interface Props {
  defaultName: string
  /** true: `defaultName` là tên máy tự đoán (chưa phải tên người dùng đã lưu). */
  guessed?: boolean
  onStart: (name: string) => void
}

/**
 * Màn hình vào xem (mọi máy dùng chung 1 link): nhập tên thiết bị → bấm XEM LIVE.
 * Lần bấm này cũng là thao tác mà TV/trình duyệt đòi hỏi trước khi cho phát có tiếng.
 * TV giữ cỡ to (đứng xa, dùng remote); máy tính và điện thoại là một thẻ gọn.
 */
export function StartOverlay({ defaultName, guessed = false, onStart }: Props) {
  useArrowNav()
  const [name, setName] = useState(defaultName)
  const [edited, setEdited] = useState(false)
  const isTv = isTvKind(detectKind(navigator.userAgent).kind)
  const trimmed = name.trim()
  const submit = () => {
    if (trimmed) onStart(trimmed)
  }

  if (isTv) {
    return (
      <form
        className="flex min-h-svh flex-col items-center justify-center gap-8 bg-zinc-950 p-8 text-white"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <BrandIcon className="size-24" />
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

  return (
    <form
      className="flex min-h-svh items-center justify-center bg-zinc-950 p-4 text-white"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <div className="flex w-full max-w-[420px] flex-col items-center gap-5 rounded-2xl bg-white/5 p-6 shadow-xl ring-1 ring-white/10 sm:p-8">
        <BrandIcon className="size-14" />
        <h1 className="text-center text-[26px] leading-tight font-semibold text-balance">Xem {APP_NAME}</h1>
        <div className="flex w-full flex-col gap-1.5">
          <label htmlFor="device-name" className="text-sm text-zinc-300">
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
            onChange={(e) => {
              setName(e.target.value)
              setEdited(true)
            }}
            className={cn('h-11 rounded-lg bg-white/10 px-3 text-base text-white placeholder:text-zinc-500', tvFocus)}
          />
          {guessed && !edited && <p className="text-xs text-zinc-400">Máy tự đoán tên, sửa được</p>}
        </div>
        <button
          type="submit"
          data-nav
          autoFocus={Boolean(defaultName)}
          disabled={!trimmed}
          className={cn(
            tvButton,
            tvPrimary,
            'h-[52px] min-h-0 w-full gap-2 rounded-xl px-4 text-lg font-bold whitespace-nowrap disabled:opacity-40',
          )}
        >
          <Play className="size-5 fill-white" /> XEM LIVE
        </button>
        <p className="text-center text-[13px] text-zinc-400">Máy sẽ nhớ tên cho lần sau.</p>
      </div>
    </form>
  )
}
