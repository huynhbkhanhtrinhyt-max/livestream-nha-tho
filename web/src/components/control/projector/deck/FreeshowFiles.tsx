import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { Clapperboard, Image, Music, Square } from 'lucide-react'
import type { FreeshowFile, FreeshowFiles as Files, FreeshowMusic, FreeshowPrepState } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { toastError } from '@/lib/toastError'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { clock } from '../../media/mediaText'
import { FreeshowPrepBar } from './DeckPrepBar'
import { filePictures } from './pictures'
import { LazyPicture } from './LazyPicture'

/** Người dùng cũng bấm được trong cửa sổ FreeShow: xem lại file nào đang chiếu. */
const REFRESH_MS = 4_000
/** Danh sách lần trước: đổi tab thì hiện ngay trong lúc xem lại thư mục, thẻ không co lại rồi bung ra (31/12). */
let lastFiles: Files | null = null
const EMPTY = 'text-sm text-muted-foreground'

interface MediaProps {
  files: FreeshowFile[]
  playing: string | null
  columns: number
  onPlay: (id: string) => void
}

/** Ảnh / video nền: ô hình như bảng slide, bấm là chiếu (Daniel chốt 29/12). */
function MediaTiles({ files, playing, columns, onPlay }: MediaProps) {
  if (files.length === 0) return <p className={EMPTY}>Thư mục chưa có ảnh / video nào. Bấm nút thư mục để xem hoặc đổi chỗ.</p>
  return (
    <div
      className="relative grid max-h-(--box) w-full gap-2 overflow-y-auto rounded-md border bg-muted/40 p-2 [--box:20rem] md:[--box:max(14rem,calc(100svh-27.5rem))]"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } as CSSProperties}
      role="group"
      aria-label="Ảnh, video nền của FreeShow"
    >
      {files.map(({ id, name, kind, seconds }) => {
        const on = id === playing
        const Icon = kind === 'image' ? Image : Clapperboard
        return (
          <button
            key={id}
            type="button"
            aria-pressed={on}
            aria-label={`Chiếu ${name}`}
            title={name}
            className={cn('w-full overflow-hidden rounded-md border-2 bg-background text-left hover:border-zinc-400 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none', on && 'border-red-600 hover:border-red-600')}
            onClick={() => onPlay(id)}
          >
            <span className="relative block aspect-video overflow-hidden bg-zinc-900">
              <LazyPicture take={() => filePictures.get(id, 0)} />
              {seconds !== null && <span className="absolute right-1 bottom-1 rounded bg-black/70 px-1 text-xs text-white tabular-nums">{clock(seconds)}</span>}
            </span>
            <span className={cn('flex items-center gap-1.5 px-1.5 py-1 text-xs font-semibold', on ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground')}>
              <Icon className="size-3.5 shrink-0" /> <span className="truncate">{on ? 'ĐANG CHIẾU' : name}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

function AudioList({ files, music, onPlay }: { files: FreeshowFile[]; music: FreeshowMusic | null; onPlay: (id: string) => void }) {
  if (files.length === 0) return <p className={EMPTY}>Thư mục chưa có bài nhạc nào. Bấm nút thư mục để xem hoặc đổi chỗ.</p>
  return (
    <ul className="max-h-80 w-full divide-y overflow-y-auto rounded-md border">
      {files.map(({ id, name, seconds }) => {
        const on = id === music?.id
        return (
          <li key={id}>
            <button
              type="button"
              aria-pressed={on}
              className={cn('flex min-h-10 w-full items-center gap-2 px-3 py-1.5 text-left text-sm font-medium hover:bg-accent focus-visible:bg-accent focus-visible:outline-none', on && 'text-red-600 dark:text-red-400')}
              onClick={() => !(on && !music?.paused) && onPlay(id)}
            >
              <Music className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate" title={name}>
                {name}
              </span>
              {on && <span className="shrink-0 text-xs font-bold">{music?.paused ? 'TẠM DỪNG' : 'ĐANG PHÁT'}</span>}
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{seconds !== null && clock(seconds)}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

interface Props {
  tab: 'media' | 'audio'
  music: FreeshowMusic | null
  prep: FreeshowPrepState
  columns: number
}

/** Tab Media và Âm thanh của FreeShow, chỉ ở kiểu "Máy này" (Daniel chốt 29/12). FreeShow đang mở thì nó phát, đang tắt thì phần mềm tự phát. */
export function FreeshowFiles({ tab, music, prep, columns }: Props) {
  const { busy, run } = useRunAction()
  const [files, setFiles] = useState<Files | null>(() => lastFiles)
  const load = useCallback(async () => {
    try {
      lastFiles = await controlService.freeshowFiles()
      setFiles(lastFiles)
    } catch (error) {
      toastError(error)
    }
  }, [])

  useEffect(() => {
    const first = setTimeout(() => void load(), 0)
    const timer = setInterval(() => void load(), REFRESH_MS)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [load])

  if (!files) return <p className={EMPTY}>Đang xem thư mục…</p>
  const progress = <FreeshowPrepBar prep={prep} part={tab} />
  if (tab === 'audio') {
    return (
      <>
        {progress}
        <AudioList files={files.audio} music={music} onPlay={(id) => void run('play', () => controlService.playFreeshowAudio(id))} />
      </>
    )
  }
  const after = async (task: Promise<void>) => {
    await task
    await load()
  }
  return (
    <>
      {files.playing && (
        <Button variant="outline" className="h-10 desk:h-8" disabled={busy !== null} onClick={() => void run('clear', () => after(controlService.clearFreeshowMedia()))}>
          <Square /> Tắt hình nền
        </Button>
      )}
      {progress}
      <MediaTiles files={files.media} playing={files.playing} columns={columns} onPlay={(id) => void run('play', () => after(controlService.playFreeshowMedia(id)))} />
    </>
  )
}
