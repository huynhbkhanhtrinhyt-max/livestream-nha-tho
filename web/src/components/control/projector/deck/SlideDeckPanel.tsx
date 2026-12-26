import { useState } from 'react'
import { LoaderCircle, Play, RefreshCw, Square } from 'lucide-react'
import type { LyricsState, ProjectorApp } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { useSlideColumns } from '@/hooks/useSlideColumns'
import { useSlideDeck } from '@/hooks/useSlideDeck'
import { toastError } from '@/lib/toastError'
import { controlService } from '@/services/serviceFactory'
import { FreeshowFix } from '../FreeshowFix'
import { APP_LABEL } from '../projectorText'
import { currentIndex, deviceOf, playingKey } from './deckText'
import { slidePictures } from './pictures'
import { ShowPicker } from './ShowPicker'
import { SlideSizeControl } from './SlideSizeControl'
import { SlideTiles } from './SlideTiles'

const Waiting = ({ text }: { text: string }) => (
  <p className="flex w-full items-center gap-2 text-sm text-muted-foreground">
    <LoaderCircle className="size-4 animate-spin" /> {text}
  </p>
)

interface AppDeckProps {
  app: ProjectorApp
  lyrics: LyricsState
  size: ReturnType<typeof useSlideColumns>
}

/** Các phần tử xếp tiếp trong hàng của `SlideDeckPanel`; phần nào cần nguyên hàng thì `w-full`. */
function AppDeck({ app, lyrics, size }: AppDeckProps) {
  const device = deviceOf(lyrics, app)
  /** API của FreeShow: chưa bật thì khung chỉnh thay chỗ bảng slide; vừa bật xong thì tải bảng ngay. */
  const api = app === 'freeshow' ? lyrics.local.freeshowApi : 'on'
  const { deck, error, loading, load } = useSlideDeck(app, `${playingKey(device)}|${api}`)
  const { busy, run } = useRunAction()
  const [version, setVersion] = useState(0)
  const showing = lyrics.local.front === app

  if (api === 'off') return <FreeshowFix title="FreeShow chưa cho chuyển slide từ hệ thống live này." showing={showing} />
  if (api === 'starting') return <Waiting text="Đang chờ FreeShow mở xong…" />
  if (error) {
    const [title, ...howTo] = error.split('\n')
    return (
      <div className="w-full rounded-md border bg-muted/40 p-3 text-sm">
        <p className="font-medium">{title}</p>
        {howTo.length > 0 && <p className="mt-0.5 text-[13px] leading-snug whitespace-pre-line text-muted-foreground italic">{howTo.join('\n')}</p>}
      </div>
    )
  }
  if (!deck) return <Waiting text="Đang đọc slide…" />

  /** Không khoá nút: người chiếu hay bấm nhanh. */
  const show = async (index: number) => {
    if (!deck.showId) return
    try {
      await controlService.showDeck({ app, showId: deck.showId, index })
    } catch (cause) {
      toastError(cause)
    }
  }

  return (
    <>
      <ShowPicker deck={deck} onPick={(id) => void load(id)} />
      {showing ? (
        <Button variant="outline" className="h-10" disabled={busy !== null} onClick={() => void run('stop', () => controlService.stopDeck(app))}>
          <Square /> Dừng chiếu
        </Button>
      ) : (
        <Button className="h-10" disabled={busy !== null || !deck.showId || deck.slides.length === 0} onClick={() => void run('start', () => controlService.showDeck({ app, showId: deck.showId ?? '', index: 0 }))}>
          {busy === 'start' ? <LoaderCircle className="animate-spin" /> : <Play />} Bắt đầu chiếu
        </Button>
      )}
      {app === 'powerpoint' && (
        <Button
          variant="ghost"
          size="icon"
          className="size-10"
          disabled={loading}
          aria-label="Tải lại ảnh slide"
          title="Vừa sửa file PowerPoint thì bấm để tải lại ảnh slide"
          onClick={() => {
            slidePictures.clear()
            setVersion((n) => n + 1)
            void load(deck.showId ?? '', true)
          }}
        >
          <RefreshCw className={loading ? 'animate-spin' : undefined} />
        </Button>
      )}
      {deck.slides.length > 0 && <SlideSizeControl canZoomIn={size.canZoomIn} canZoomOut={size.canZoomOut} onZoom={size.zoom} />}
      {deck.slides.length === 0 ? (
        <p className="w-full text-sm text-muted-foreground">{deck.showId ? 'Bài này chưa có slide nào.' : `Chưa mở bài nào trong ${APP_LABEL[app]}.`}</p>
      ) : (
        <SlideTiles deck={deck} current={showing ? currentIndex(deck, device) : null} columns={size.columns} version={version} onShow={(index) => void show(index)} />
      )}
    </>
  )
}

/**
 * Bảng slide của kiểu "Máy này" (Daniel chốt 26/12): xem hết slide của bài đang mở, bấm slide nào chiếu slide đó, chọn bài khác, bắt đầu / dừng
 * chiếu, phóng to / thu nhỏ. Có cả trên điện thoại. Mở cả PowerPoint và FreeShow thì có 2 nút chuyển, ban đầu theo phần mềm đang chiếu.
 */
export function SlideDeckPanel({ lyrics }: { lyrics: LyricsState }) {
  const { openApps, front } = lyrics.local
  const [picked, setPicked] = useState<ProjectorApp | null>(null)
  const size = useSlideColumns()
  if (openApps.length === 0) return null
  const app = picked && openApps.includes(picked) ? picked : front && openApps.includes(front) ? front : openApps[0]

  return (
    <section className="flex flex-wrap items-center gap-2" aria-label="Bảng slide">
      {openApps.length > 1 && (
        <div className="grid grid-cols-2 gap-1 max-sm:w-full" role="group" aria-label="Xem slide của phần mềm nào">
          {openApps.map((value) => (
            <Button key={value} variant={value === app ? 'secondary' : 'ghost'} aria-pressed={value === app} className="h-10 border px-3 font-semibold" onClick={() => setPicked(value)}>
              {APP_LABEL[value]}
              {value === front && <span className="size-2 rounded-full bg-red-600" title="Đang chiếu" />}
            </Button>
          ))}
        </div>
      )}
      <AppDeck key={app} app={app} lyrics={lyrics} size={size} />
    </section>
  )
}
