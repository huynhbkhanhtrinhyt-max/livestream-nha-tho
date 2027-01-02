import { useState } from 'react'
import type { LocalSettingsPatch, LyricsState, VoteState } from '@shared/protocol'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { STORAGE_KEYS } from '@/config'
import { useRunAction } from '@/hooks/useRunAction'
import { useSlideKeys } from '@/hooks/useSlideKeys'
import { readSetting, saveSetting } from '@/lib/localSetting'
import { controlService } from '@/services/serviceFactory'
import type { DeckApp } from './deck/AppPicker'
import { MusicBar } from './deck/MusicBar'
import { SlideDeckPanel } from './deck/SlideDeckPanel'
import { LocalNotes } from './LocalNotes'
import { localDevice, slidePosition } from './localText'
import { SlideStylePicker } from './SlideStylePicker'
import { ProjectorOptions } from './ProjectorOptions'

/** Phần mềm chọn lần trước trên máy này. */
const savedApp = (): DeckApp => (['freeshow', 'vote'] as const).find((app) => app === readSetting(STORAGE_KEYS.deckApp)) ?? 'powerpoint'
const KEY = 'rounded border bg-muted px-1.5 font-semibold text-foreground'

/**
 * Kiểu "Máy này" (Daniel chốt 25/12): máy chính vừa chiếu slide vừa phát live. Xếp gọn 26/12 để bảng slide nằm ngang hình Xem live: phần mềm nào
 * đang chiếu (LocalStatus, dưới tên thẻ) → cách hiện lên hình → bảng slide → câu báo và nút chỉnh ở cuối. Qua slide: bấm ô slide, hoặc phím ← →
 * trên bàn phím (Daniel chốt 26/12, bỏ 2 nút Trước / Sau). Chưa mở OBS thì các nút cách hiện vẫn dùng được: khung Xem live và máy chiếu đi theo (29/12).
 */
export function LocalPanel({ lyrics, votes, obsReady, isMainPc }: { lyrics: LyricsState; votes: VoteState; obsReady: boolean; isMainPc: boolean }) {
  const { busy, run } = useRunAction()
  const { settings, screens, screenId, front, slideStyle } = lyrics.local
  /** Bảng slide đang ở phần mềm nào: ban đầu theo phần mềm đang chiếu, không thì theo lần trước. */
  const [picked, setPicked] = useState<DeckApp | null>(null)
  const app = picked ?? (votes.showing ? 'vote' : front) ?? savedApp()
  const pick = (next: DeckApp) => {
    setPicked(next)
    saveSetting(STORAGE_KEYS.deckApp, next)
  }
  const device = localDevice(lyrics)
  /** FreeShow chưa bật API thì phím chưa qua slide được: khung [Chỉnh giúp FreeShow] đang thay chỗ bảng slide. */
  const canStep = !votes.showing && device?.online === true && (device.app !== 'freeshow' || lyrics.local.ownShow || lyrics.local.freeshowApi === 'on')
  useSlideKeys(canStep)
  const change = (patch: LocalSettingsPatch, done?: string) => void run('local', async () => void (await controlService.updateLocal(patch)), done)

  return (
    <div className="space-y-2.5">
      <ProjectorOptions voting={votes.showing} settings={settings} disabled={busy !== null} onChange={change} end={app === 'powerpoint' && <SlideStylePicker style={slideStyle} />}>
        {screens.length > 2 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">Máy chiếu là màn hình:</span>
            <Select value={screenId ?? ''} onValueChange={(id) => change({ screenId: id }, 'Đã đổi màn hình máy chiếu')} disabled={!obsReady || busy !== null}>
              <SelectTrigger className="h-10 desk:h-8 min-w-56 flex-1 bg-background sm:flex-none" aria-label="Chọn màn hình máy chiếu">
                <SelectValue placeholder="Chọn màn hình" />
              </SelectTrigger>
              <SelectContent>
                {screens.map((screen) => (
                  <SelectItem key={screen.id} value={screen.id}>
                    {screen.name}
                    {screen.primary && ' · màn hình chính'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </ProjectorOptions>
      <SlideDeckPanel app={app} onPick={pick} lyrics={lyrics} votes={votes} isMainPc={isMainPc} />
      {lyrics.local.music && <MusicBar music={lyrics.local.music} />}
      {canStep && device.slide?.index && (
        <p className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span className="tabular-nums">Slide {slidePosition(device)}</span>
          <span className="max-md:hidden">
            Phím <kbd className={KEY}>←</kbd> <kbd className={KEY}>→</kbd> trên bàn phím để qua slide
          </span>
        </p>
      )}
      <LocalNotes lyrics={lyrics} />
    </div>
  )
}
