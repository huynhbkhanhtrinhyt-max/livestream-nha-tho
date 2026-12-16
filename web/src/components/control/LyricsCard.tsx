import { Layers, Presentation } from 'lucide-react'
import type { LyricsState, ProjectionMode } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { controlService, USE_MOCK } from '@/services/serviceFactory'
import { CopyButton } from './CopyButton'
import { StatusDot } from './StatusDot'
import { TONE_TEXT, type Tone } from './tone'

const MODES: Array<{ mode: ProjectionMode; label: string; done: string }> = [
  { mode: 'off', label: 'Tắt', done: 'Đã tắt trình chiếu trên hình' },
  { mode: 'lyrics', label: 'Chỉ lời', done: 'Đang hiện lời 2 dòng' },
  { mode: 'corner', label: 'Slide góc', done: 'Đang hiện slide nhỏ ở góc' },
  { mode: 'full', label: 'Cả slide', done: 'Đang hiện cả slide' },
]

interface Props {
  lyrics: LyricsState
  /** Link máy live (http://IP) để laptop trình chiếu tải file gửi lời. */
  lanUrl: string
  obsReady: boolean
}

/** Trên hình đang có gì (hoặc vì sao không có gì), bằng lời đời thường. */
function describe({ mode, slide, display, sender }: LyricsState): string {
  if (!sender?.online) return 'Laptop trình chiếu chưa nối'
  if (!slide) return 'Laptop chưa trình chiếu (chưa bấm F5 trong PowerPoint)'
  if (mode === 'off') return 'Đang Tắt: trên hình chỉ có camera'
  if (display) return ''
  if (mode !== 'lyrics') return 'Đang chờ ảnh slide từ laptop…'
  return slide.kind === 'home' ? 'Trang home: ẩn, chỉ thấy camera' : 'Slide này không có chữ: chỉ thấy camera'
}

/**
 * Trình chiếu PowerPoint lên hình (Daniel chốt 16/12): Tắt · Chỉ lời (2 dòng mép dưới) · Slide góc · Cả slide.
 * Người chiếu chuyển slide nào, TV và Facebook/YouTube đổi theo ngay.
 */
export function LyricsCard({ lyrics, lanUrl, obsReady }: Props) {
  const { busy, run } = useRunAction()
  const { mode, sender, slide, display, inObs } = lyrics
  const senderTone: Tone = sender?.online ? 'ok' : sender ? 'live' : 'off'
  const senderText = sender?.online ? 'Đã nối' : sender ? 'Mất liên lạc' : 'Chưa nối'
  const downloadUrl = `${lanUrl}/gui-loi-bai-hat.cmd`
  const note = describe(lyrics)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Presentation className="size-5" /> Trình chiếu (PowerPoint)
        </CardTitle>
        <CardDescription>
          {slide?.index ? `Slide ${slide.index}/${slide.total ?? '?'} đang chiếu. ` : ''}Hiện trên TV và Facebook/YouTube
        </CardDescription>
        <CardAction className={cn('flex items-center gap-2 text-sm font-medium', TONE_TEXT[senderTone])}>
          <StatusDot tone={senderTone} /> Laptop: {senderText}
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3">
        {!sender?.online && (
          <div className="space-y-2 rounded-md bg-muted p-3 text-sm">
            <p>Trên laptop trình chiếu (cùng wifi): mở link này, tải về rồi bấm đúp file vừa tải. Lần đầu nhập mã PIN.</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded bg-background px-2 py-1 text-xs">{downloadUrl}</code>
              <CopyButton text={downloadUrl} small />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MODES.map((m) => (
            <Button
              key={m.mode}
              variant={mode === m.mode ? 'default' : 'outline'}
              aria-pressed={mode === m.mode}
              className={cn('h-12 text-base font-semibold', mode === m.mode && m.mode !== 'off' && 'bg-red-600 hover:bg-red-700')}
              disabled={busy !== null}
              onClick={() => void run(m.mode, async () => void (await controlService.setLyricsMode(m.mode)), m.done)}
            >
              {m.label}
            </Button>
          ))}
        </div>

        <div className="flex min-h-20 items-center justify-center rounded-md border bg-zinc-950 p-3 text-center text-white">
          {display?.kind === 'lyrics' ? (
            <div>
              {display.lines.map((line, i) => (
                <p key={i} className="font-semibold">
                  {line}
                </p>
              ))}
            </div>
          ) : display?.kind === 'slide' ? (
            USE_MOCK ? (
              <p className="text-sm text-zinc-300">[Ảnh slide {display.size === 'full' ? 'phủ kín' : 'ở góc'}]</p>
            ) : (
              <img src={`/api/slide-image.jpg?v=${display.version}`} alt="Slide đang hiện" className="max-h-36 rounded" />
            )
          ) : (
            <p className="text-sm text-zinc-400">{note}</p>
          )}
        </div>

        {obsReady && inObs === false && (
          <div className="flex flex-col gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-800 sm:flex-row sm:items-center">
            <p className="flex-1">OBS chưa có lớp trình chiếu nên chưa lên hình. Bấm 1 lần để thêm vào mọi cảnh.</p>
            <Button
              variant="outline"
              className="h-10 bg-white"
              disabled={busy !== null}
              onClick={() => void run('obs', async () => void (await controlService.addLyricsToObs()), 'Đã thêm lớp trình chiếu vào OBS')}
            >
              <Layers /> Thêm vào OBS
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
