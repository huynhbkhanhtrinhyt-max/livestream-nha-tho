import { useState } from 'react'
import type { LyricsState, VoteState } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { STORAGE_KEYS } from '@/config'
import { useSlideColumns } from '@/hooks/useSlideColumns'
import { readSetting, saveSetting } from '@/lib/localSetting'
import { AppDeck } from './AppDeck'
import { VotePanel } from '../vote/VotePanel'
import { AppPicker, type DeckApp } from './AppPicker'
import { FolderButton } from './FolderButton'
import { FreeshowFiles } from './FreeshowFiles'
import { SlideSizeControl } from './SlideSizeControl'

type FreeshowTab = 'shows' | 'media' | 'audio'
const FREESHOW_TABS: Array<{ tab: FreeshowTab; label: string }> = [
  { tab: 'shows', label: 'Bài hát' },
  { tab: 'media', label: 'Media' },
  { tab: 'audio', label: 'Âm thanh' },
]
const savedTab = (): FreeshowTab => FREESHOW_TABS.find(({ tab }) => tab === readSetting(STORAGE_KEYS.freeshowTab))?.tab ?? 'shows'

interface Props {
  app: DeckApp
  onPick: (app: DeckApp) => void
  lyrics: LyricsState
  votes: VoteState
  isMainPc: boolean
}

/**
 * Bảng slide của kiểu "Máy này" (Daniel chốt 26/12): xem hết slide của bài đang chọn, bấm slide nào chiếu slide đó, chọn bài khác, bắt đầu / dừng
 * chiếu, phóng to / thu nhỏ. Có cả trên điện thoại. Từ 29/12 lúc nào cũng chọn được PowerPoint hay FreeShow (1 nút, AppPicker), không cần mở phần mềm nào: PowerPoint lấy bài
 * trong thư mục, FreeShow đang tắt thì phần mềm tự đọc file bài hát rồi tự chiếu. `app` do LocalPanel giữ (nút Kiểu chiếu chỉ có ở PowerPoint).
 */
export function SlideDeckPanel({ app, onPick, lyrics: given, votes, isMainPc }: Props) {
  /** Bảng bầu cử đi lên hình bằng đường của bài FreeShow tự chiếu: đừng để mục FreeShow tưởng là bài của nó. */
  const lyrics = votes.showing ? { ...given, local: { ...given.local, front: null } } : given
  const { front, freeshowApi, ownShow, music, freeshowPrep } = lyrics.local
  const [tab, setTab] = useState<FreeshowTab>(savedTab)
  const openTab = (next: FreeshowTab) => {
    setTab(next)
    saveSetting(STORAGE_KEYS.freeshowTab, next)
  }
  const size = useSlideColumns()
  /** FreeShow đang mở mà chưa bật API thì chỉ có khung chỉnh (AppDeck lo). */
  const usable = app === 'freeshow' && (ownShow || freeshowApi === 'on')
  const filesTab = usable && tab !== 'shows' ? tab : null
  const folder = app !== 'vote' && <FolderButton key={app} app={app} isMainPc={isMainPc} />

  return (
    <section className="flex flex-wrap items-center gap-2" aria-label="Bảng slide">
      <AppPicker app={app} front={votes.showing ? 'vote' : front} onPick={onPick} />
      {usable && (
        <div className="flex gap-1 max-sm:w-full" role="group" aria-label="Phần của FreeShow">
          {FREESHOW_TABS.map(({ tab: value, label }) => (
            <Button key={value} variant={value === tab ? 'default' : 'outline'} aria-pressed={value === tab} className="h-10 px-3 max-sm:flex-1 desk:h-8 desk:text-[13px]" onClick={() => openTab(value)}>
              {label}
            </Button>
          ))}
        </div>
      )}
      {app === 'vote' ? (
        <VotePanel votes={votes} />
      ) : filesTab ? (
        <>
          {folder}
          {filesTab === 'media' && <SlideSizeControl canZoomIn={size.canZoomIn} canZoomOut={size.canZoomOut} onZoom={size.zoom} />}
          <FreeshowFiles tab={filesTab} music={music} prep={freeshowPrep} columns={size.columns} />
        </>
      ) : (
        <AppDeck key={app} app={app} lyrics={lyrics} size={size} folder={folder} />
      )}
    </section>
  )
}
