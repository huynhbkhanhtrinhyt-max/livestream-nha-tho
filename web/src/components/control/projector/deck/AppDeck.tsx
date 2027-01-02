import { useEffect, useRef, useState, type ReactNode } from 'react'
import { LoaderCircle, Play, RefreshCw, Square } from 'lucide-react'
import type { DeckKind, LyricsState, ProjectorApp } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import type { useSlideColumns } from '@/hooks/useSlideColumns'
import { useSlideDeck } from '@/hooks/useSlideDeck'
import { toastError } from '@/lib/toastError'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { needsPowerpoint } from '../slideStyleText'
import { ACTION } from '../../sources/compact'
import { PowerpointNeeded } from './PowerpointNeeded'
import { FreeshowFix } from '../FreeshowFix'
import { DeckPrepBar, FreeshowPrepBar } from './DeckPrepBar'
import { currentIndex, deviceOf, isPending, isPlaying, playingKey } from './deckText'
import { slidePictures } from './pictures'
import { ShowPicker } from './ShowPicker'
import { SlideSizeControl } from './SlideSizeControl'
import { SlideTiles } from './SlideTiles'

const Waiting = ({ text }: { text: string }) => (
  <p className="flex w-full items-center gap-2 text-sm text-muted-foreground">
    <LoaderCircle className="size-4 animate-spin" /> {text}
  </p>
)

const EMPTY: Record<ProjectorApp, string> = {
  powerpoint: 'Thư mục chưa có file PowerPoint nào. Bấm nút thư mục để mở ra chép file vào, hoặc chọn thư mục khác.',
  freeshow: 'Chưa có bài hát FreeShow nào trên máy này. Mở FreeShow để soạn, hoặc bấm nút thư mục để chọn chỗ đang để bài hát.',
}

interface AppDeckProps {
  app: ProjectorApp
  lyrics: LyricsState
  size: ReturnType<typeof useSlideColumns>
  /** Nút thư mục: lúc nào cũng có, kể cả khi chưa đọc được bài nào. */
  folder: ReactNode
}

/** Slide của 1 phần mềm: chọn bài, chiếu / dừng, ô slide. Các phần tử xếp tiếp trong hàng của `SlideDeckPanel`; phần nào cần nguyên hàng thì `w-full`. */
export function AppDeck({ app, lyrics, size, folder }: AppDeckProps) {
  const device = deviceOf(lyrics, app)
  const { playing, folderStamp, showsStamp, ownShow } = lyrics.local
  /** API của FreeShow (chỉ cần khi FreeShow đang mở): chưa bật thì khung chỉnh thay chỗ bảng slide; vừa bật xong thì tải bảng ngay. */
  const api = app === 'freeshow' && !ownShow ? lyrics.local.freeshowApi : 'on'
  const stamp = app === 'powerpoint' ? folderStamp : ownShow ? showsStamp : ''
  const { deck, error, loading, load } = useSlideDeck(app, `${playingKey(device, playing)}|${api}|${app === 'freeshow' && ownShow}`, stamp, !device?.slide?.index)
  const { busy, run } = useRunAction()
  const [version, setVersion] = useState(0)
  /** Vừa bấm chiếu 1 bài chưa mở sẵn xong: tên bài đó, để báo "xong sẽ tự chiếu". */
  /** Đang hỏi: bấm chiếu game ở kiểu Nhẹ máy. `index`: ô vừa bấm. */
  const [asking, setAsking] = useState<{ kind: DeckKind; index: number } | null>(null)
  const [opening, setOpening] = useState<string | null>(null)
  const prep = app === 'powerpoint' ? lyrics.local.deckPrep : null
  const showing = lyrics.local.front === app
  const seen = useRef(stamp)

  // File trong thư mục vừa được sửa: ảnh cũ bỏ đi.
  useEffect(() => {
    if (seen.current === stamp) return
    seen.current = stamp
    slidePictures.clear()
    setVersion((n) => n + 1)
  }, [stamp])

  if (api === 'off') return <FreeshowFix title="FreeShow chưa cho chuyển slide từ hệ thống live này." showing={showing} />
  if (api === 'starting') return <Waiting text="Đang chờ FreeShow mở xong…" />
  if (error) {
    const [title, ...howTo] = error.split('\n')
    return (
      <div className="flex w-full items-start gap-2 rounded-md border bg-muted/40 p-3 text-sm">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{title}</p>
          {howTo.length > 0 && <p className="mt-0.5 text-[13px] leading-snug whitespace-pre-line text-muted-foreground italic">{howTo.join('\n')}</p>}
        </div>
        {folder}
      </div>
    )
  }
  if (!deck) {
    const reading = app === 'freeshow' && lyrics.local.freeshowPrep.shows !== null
    return reading ? <FreeshowPrepBar prep={lyrics.local.freeshowPrep} part="shows" /> : <Waiting text="Đang đọc slide…" />
  }

  const start = async (index: number, agreed = false) => {
    if (!deck.showId) return
    // Đang chiếu chính bài đó bằng ảnh rồi thì khỏi hỏi lại mỗi slide.
    const asPicture = agreed || (lyrics.local.asPicture && isPlaying(deck, device, playing))
    const kind = asPicture ? null : needsPowerpoint(deck, lyrics.local.slideStyle)
    if (kind) return setAsking({ kind, index })
    if (isPending(prep, deck.showId)) setOpening(deck.title)
    try {
      await controlService.showDeck({ app, showId: deck.showId, index, ...(asPicture && { asPicture }) })
    } finally {
      setOpening(null)
    }
  }
  /** Không khoá nút: người chiếu hay bấm nhanh. */
  const show = async (index: number, agreed = false) => {
    try {
      await start(index, agreed)
    } catch (cause) {
      toastError(cause)
    }
  }

  /** Đang chiếu bài khác: đổi thẳng sang bài này, khỏi phải dừng trước (29/12). */
  const other = lyrics.local.front !== null && !(showing && isPlaying(deck, device, playing))

  return (
    <>
      <PowerpointNeeded kind={asking?.kind ?? null} showId={deck.showId ?? ''} onClose={() => setAsking(null)} onPicture={() => void (asking && show(asking.index, true))} />
      <ShowPicker deck={deck} prep={prep} onPick={(id) => void load(id)} />
      {(!showing || other) && (
        <Button className={ACTION} disabled={busy !== null || !deck.showId || deck.slides.length === 0} onClick={() => void run('start', () => start(0))}>
          {busy === 'start' ? <LoaderCircle className="animate-spin" /> : <Play />} {other ? 'Chiếu bài này' : 'Bắt đầu chiếu'}
        </Button>
      )}
      {showing && (
        <Button className={cn(ACTION, 'bg-red-600 text-white hover:bg-red-700')} disabled={busy !== null} onClick={() => void run('stop', () => controlService.stopDeck(app))}>
          <Square className="fill-white" /> Dừng chiếu
        </Button>
      )}
      {app === 'powerpoint' && (
        <Button
          variant="ghost"
          size="icon"
          className="size-10 desk:size-8"
          disabled={loading}
          aria-label="Tải lại ảnh slide"
          title="Tải lại ảnh slide"
          onClick={() => {
            slidePictures.clear()
            setVersion((n) => n + 1)
            void load(deck.showId ?? '', true)
          }}
        >
          <RefreshCw className={loading ? 'animate-spin' : undefined} />
        </Button>
      )}
      {folder}
      {deck.slides.length > 0 && <SlideSizeControl canZoomIn={size.canZoomIn} canZoomOut={size.canZoomOut} onZoom={size.zoom} />}
      {app === 'powerpoint' ? <DeckPrepBar prep={prep} opening={opening} /> : <FreeshowPrepBar prep={lyrics.local.freeshowPrep} part="shows" />}
      {deck.slides.length === 0 ? (
        <p className="w-full text-sm text-muted-foreground">{deck.showId ? 'Bài này chưa có slide nào.' : EMPTY[app]}</p>
      ) : (
        <SlideTiles deck={deck} current={showing ? currentIndex(deck, device, playing) : null} columns={size.columns} version={version} onShow={(index) => void show(index)} />
      )}
    </>
  )
}

