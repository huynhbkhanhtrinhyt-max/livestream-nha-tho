import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { AUDIO_MAX_DB, AUDIO_MIN_DB, audioWarning, meterFraction, type StudioAudio } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useLostAfterSeen } from '@/hooks/useDelayedFlag'
import type { LiveLevel } from '@/hooks/useStudioFeed'
import { cn } from '@/lib/utils'
import { ConnectionNote } from '../ConnectionNote'

/** Xanh tới -18 dB, vàng tới -6 dB, đỏ từ -6 dB (thang -60..0 dB). */
const METER_GRADIENT = 'linear-gradient(to right, #16a34a 0%, #16a34a 70%, #f59e0b 70%, #f59e0b 90%, #dc2626 90%)'
/** Kéo thanh âm lượng: chờ tay dừng chừng này mới gửi OBS (đỡ gửi dồn). */
const COMMIT_MS = 250
/** Nguồn từng có tiếng mà ngưng báo mức liên tục chừng này thì coi là mất kết nối (rút dây, soundcard tuột). */
const SOURCE_LOST_MS = 5_000

const WARNING_TEXT = { clip: 'Sắp rè: kéo nhỏ lại', silent: 'Chưa nghe tiếng: kiểm dây / bàn mixer' } as const

interface Props {
  audio: StudioAudio
  level: LiveLevel | undefined
  onChange: (patch: { volumeDb?: number; muted?: boolean }) => Promise<void>
  /** Chữ đầu khung, mặc định là tên nguồn. */
  title?: string
  /** Nguồn vốn tắt tiếng sẵn (nút loa trên hàng nguồn): nút ghi việc sẽ làm, không tô đỏ như đang có lỗi, không báo "kiểm dây / bàn mixer". */
  quiet?: boolean
}

/**
 * 1 nguồn tiếng: thanh đo mức (xanh/vàng/đỏ + vạch đỉnh), thanh kéo âm lượng (-60..+6 dB), nút tắt tiếng, cảnh báo.
 * Thanh kéo không bao giờ bị khoá: khoá giữa lúc kéo thì trình duyệt huỷ thao tác kéo của người vận hành.
 */
export function AudioStrip({ audio, level, onChange, title, quiet = false }: Props) {
  const [draft, setDraft] = useState<number | null>(null)
  const [muting, setMuting] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Lần kéo mới nhất: gửi xong lần cũ thì không xoá số đang kéo (thanh không nhảy về giữa lúc kéo).
  const dragSeq = useRef(0)
  const volume = draft ?? audio.volumeDb
  const lit = audio.muted || !level ? 0 : meterFraction(level.levelDb)
  const peak = audio.muted || !level ? 0 : meterFraction(level.peakDb)
  const warning = audioWarning(level, audio.muted, level?.silentMs ?? 0)
  const lost = useLostAfterSeen(level !== undefined || audio.muted, SOURCE_LOST_MS) && !quiet

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  const drag = (value: number) => {
    setDraft(value)
    dragSeq.current += 1
    const seq = dragSeq.current
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      try {
        await onChange({ volumeDb: value })
      } finally {
        if (dragSeq.current === seq) setDraft(null)
      }
    }, COMMIT_MS)
  }

  const toggleMute = async () => {
    setMuting(true)
    try {
      await onChange({ muted: !audio.muted })
    } finally {
      setMuting(false)
    }
  }

  return (
    <div className={cn('space-y-2', !quiet && 'rounded-md border p-3')}>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-medium">{title ?? audio.name}</p>
        <Button
          variant={audio.muted ? 'default' : 'outline'}
          className={cn('h-10 shrink-0', audio.muted && !quiet && 'bg-red-600 text-white hover:bg-red-700')}
          aria-pressed={audio.muted}
          disabled={muting}
          onClick={() => void toggleMute()}
        >
          {audio.muted !== quiet ? <VolumeX /> : <Volume2 />} {!audio.muted ? 'Tắt tiếng' : quiet ? 'Bật tiếng' : 'Đang tắt tiếng'}
        </Button>
      </div>
      <div className="relative h-2.5 overflow-hidden rounded-full bg-muted" aria-label={`Mức tiếng ${audio.name}`}>
        <div
          className="h-full transition-[width] duration-100"
          style={{ width: `${lit * 100}%`, backgroundImage: METER_GRADIENT, backgroundSize: lit > 0 ? `${100 / lit}% 100%` : undefined }}
        />
        {peak > 0 && <div className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `calc(${peak * 100}% - 1px)` }} />}
      </div>
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={AUDIO_MIN_DB}
          max={AUDIO_MAX_DB}
          step={0.5}
          value={volume}
          onChange={(e) => drag(Number(e.target.value))}
          aria-label={`Âm lượng ${audio.name}`}
          className="h-10 flex-1 accent-zinc-900"
        />
        <span className="w-16 text-right text-sm tabular-nums">{volume > 0 ? '+' : ''}{volume.toFixed(1)} dB</span>
      </div>
      {lost ? (
        <ConnectionNote tone="lost">Mất kết nối: kiểm tra dây/soundcard của nguồn này</ConnectionNote>
      ) : (
        warning && !(quiet && warning === 'silent') && (
          <p className={cn('text-sm font-medium', warning === 'clip' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400')}>⚠ {WARNING_TEXT[warning]}</p>
        )
      )}
    </div>
  )
}
