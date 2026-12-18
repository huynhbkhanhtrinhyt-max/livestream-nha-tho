import type { ReactNode } from 'react'
import type { PlaybackMode, PlayerState } from '@shared/protocol'
import { AUDIO_BARS, audioBars, SILENCE_LEVEL } from '@/lib/audioLevel'
import type { Level, PlayerStats } from '@/lib/player/types'
import { cn } from '@/lib/utils'

type Tone = 'ok' | 'warn' | 'bad' | 'off'

// Màu cho nền tối của trang xem (khác bảng màu của trang điều khiển nền sáng).
const DOT: Record<Tone, string> = { ok: 'bg-green-500', warn: 'bg-amber-400', bad: 'bg-red-500', off: 'bg-zinc-600' }
const TEXT: Record<Tone, string> = { ok: 'text-green-400', warn: 'text-amber-300', bad: 'text-red-400', off: 'text-zinc-400' }
const LEVEL_TONE: Record<Level, Tone> = { good: 'ok', fair: 'warn', poor: 'bad' }

const VIDEO_LABEL: Record<Level, string> = { good: 'Tốt', fair: 'Hơi giật', poor: 'Giật, đứng hình' }
const NETWORK_LABEL: Record<Level, string> = { good: 'Tốt', fair: 'Hơi yếu', poor: 'Yếu, hình có thể giật' }

function AudioMeter({ level }: { level: number }) {
  const lit = audioBars(level)
  return (
    <span className="inline-flex items-end gap-1" aria-hidden>
      {Array.from({ length: AUDIO_BARS }, (_, i) => (
        <span
          key={i}
          className={cn(
            'h-4 w-2 rounded-sm',
            i >= lit ? 'bg-white/15' : i >= AUDIO_BARS - 1 ? 'bg-red-500' : i >= AUDIO_BARS - 2 ? 'bg-amber-400' : 'bg-green-500',
          )}
        />
      ))}
    </span>
  )
}

function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={cn('flex items-center gap-2', TEXT[tone])}>
      <span className={cn('size-2.5 shrink-0 rounded-full', DOT[tone])} />
      {children}
    </span>
  )
}

/** Số trễ cụ thể (ms, viết liền không dấu phân cách); chưa đo được thì nói chung chung. */
function delayText(mode: PlaybackMode, latencyMs: number | null): string {
  if (latencyMs !== null) return `trễ ${Math.round(latencyMs)} ms`
  return mode === 'hls' ? 'trễ khoảng 5 giây' : 'đang đo trễ…'
}

function picture(view: PlayerState, mode: PlaybackMode, stats: PlayerStats | null): [Tone, string] {
  if (view === 'playing') {
    const video = stats?.video ?? 'good'
    return [LEVEL_TONE[video], `${VIDEO_LABEL[video]} · ${delayText(mode, stats?.latencyMs ?? null)}`]
  }
  if (view === 'offline') return ['off', 'Chưa phát sóng']
  if (view === 'connecting') return ['warn', 'Đang kết nối…']
  if (view === 'error') return ['bad', 'Mất tín hiệu, đang thử lại']
  if (view === 'unsupported') return ['bad', 'Máy này không xem được']
  return ['off', '—']
}

/** "Kiểm tra nhanh" (điện thoại dọc): hình, tiếng, mạng — để người vận hành đi các tầng kiểm tra mà khỏi bật loa. */
export function QuickCheck({ view, mode, stats }: { view: PlayerState; mode: PlaybackMode; stats: PlayerStats | null }) {
  const playing = view === 'playing'
  const [pictureTone, pictureText] = picture(view, mode, stats)
  const level = stats?.audioLevel ?? null

  return (
    <section className="rounded-2xl bg-white/5 p-4">
      <h2 className="mb-3 text-base font-semibold">Kiểm tra nhanh</h2>
      <dl className="grid grid-cols-[4rem_1fr] items-center gap-y-3 text-[15px]">
        <dt className="text-zinc-400">Hình</dt>
        <dd>
          <Status tone={pictureTone}>{pictureText}</Status>
        </dd>
        <dt className="text-zinc-400">Tiếng</dt>
        <dd>
          {!playing ? (
            <span className="text-zinc-500">—</span>
          ) : level === null ? (
            <span className="text-zinc-400">Máy này không đo được, bấm Bật tiếng để nghe</span>
          ) : (
            <span className="flex items-center gap-3">
              <AudioMeter level={level} />
              <span className={level >= SILENCE_LEVEL ? 'text-green-400' : 'text-amber-300'}>
                {level >= SILENCE_LEVEL ? 'có tiếng' : 'đang im lặng'}
              </span>
            </span>
          )}
        </dd>
        <dt className="text-zinc-400">Mạng</dt>
        <dd>
          {playing && stats?.network ? (
            <Status tone={LEVEL_TONE[stats.network]}>{NETWORK_LABEL[stats.network]}</Status>
          ) : (
            <span className="text-zinc-500">{playing ? 'Không đo được' : '—'}</span>
          )}
        </dd>
      </dl>
      <p className="mt-3 text-xs text-zinc-500">Số trễ tính từ máy chủ tới máy này, chưa gồm thời gian OBS xử lý.</p>
    </section>
  )
}
