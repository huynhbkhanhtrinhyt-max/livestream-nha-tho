import { useRef, useState } from 'react'
import { Loader2, Play } from 'lucide-react'
import { BrandIcon } from '@/components/BrandIcon'
import { APP_NAME, STORAGE_KEYS } from '@/config'
import { cn } from '@/lib/utils'
import { tvButton, tvFocus, tvPrimary } from '../viewer/tvStyles'

/** Bấm tên phần mềm đủ số lần này (mỗi lần cách nhau không quá TAP_GAP_MS) thì hiện ô mật khẩu. */
const SECRET_TAPS = 3
const TAP_GAP_MS = 1_000
const FIELD = cn('h-11 w-full rounded-lg bg-white/10 px-3 text-base text-white placeholder:text-zinc-500', tvFocus)

interface Props {
  busy: boolean
  error: string | null
  onJoin: (name: string, password: string) => void
}

/**
 * Người ở xa vào xem: chỉ có ô tên, bấm XEM LIVE là xem (nhà thờ bật duyệt thì phải chờ). Ô mật khẩu (khỏi chờ) được giấu: bấm 3 lần vào chữ
 * "Live Nhà Thờ" mới hiện (Daniel chốt 24/12).
 */
export function RemoteJoinForm({ busy, error, onJoin }: Props) {
  const [name, setName] = useState(() => localStorage.getItem(STORAGE_KEYS.remoteName) ?? '')
  const [password, setPassword] = useState('')
  const [secret, setSecret] = useState(false)
  const taps = useRef({ count: 0, at: 0 })
  const trimmed = name.trim()

  const tapTitle = () => {
    const now = Date.now()
    taps.current = { count: now - taps.current.at > TAP_GAP_MS ? 1 : taps.current.count + 1, at: now }
    if (taps.current.count >= SECRET_TAPS) setSecret(true)
  }

  return (
    <form
      className="flex min-h-svh items-center justify-center bg-zinc-950 p-4 text-white"
      onSubmit={(event) => {
        event.preventDefault()
        if (trimmed && !busy) onJoin(trimmed, password.trim())
      }}
    >
      <div className="flex w-full max-w-[420px] flex-col items-center gap-5 rounded-2xl bg-white/5 p-6 shadow-xl ring-1 ring-white/10 sm:p-8">
        <BrandIcon className="size-14" />
        <h1 className="text-center text-[26px] leading-tight font-semibold select-none" style={{ touchAction: 'manipulation' }} onClick={tapTitle}>
          {APP_NAME}
        </h1>
        <div className="flex w-full flex-col gap-1.5">
          <label htmlFor="remote-name" className="text-sm text-zinc-300">
            Tên của bạn
          </label>
          <input id="remote-name" autoComplete="name" maxLength={40} value={name} placeholder="Ví dụ: Nguyễn Văn A" onChange={(e) => setName(e.target.value)} className={FIELD} />
        </div>
        {secret && (
          <div className="flex w-full flex-col gap-1.5">
            <label htmlFor="remote-password" className="text-sm text-zinc-300">
              Mật khẩu
            </label>
            <input
              id="remote-password"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              maxLength={40}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={FIELD}
            />
          </div>
        )}
        {error && (
          <p role="alert" className="w-full rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-200">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={!trimmed || busy}
          className={cn(tvButton, tvPrimary, 'h-[52px] min-h-0 w-full gap-2 rounded-xl px-4 text-lg font-bold whitespace-nowrap disabled:opacity-40')}
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : <Play className="size-5 fill-white" />} XEM LIVE
        </button>
      </div>
    </form>
  )
}
