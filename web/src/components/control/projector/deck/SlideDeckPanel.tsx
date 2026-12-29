import { useState } from 'react'
import type { LyricsState, ProjectorApp } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useSlideColumns } from '@/hooks/useSlideColumns'
import { APP_LABEL } from '../projectorText'
import { AppDeck } from './AppDeck'
import { FolderButton } from './FolderButton'
import { FreeshowFiles } from './FreeshowFiles'
import { SlideSizeControl } from './SlideSizeControl'

type FreeshowTab = 'shows' | 'media' | 'audio'
const APPS: ProjectorApp[] = ['powerpoint', 'freeshow']
const FREESHOW_TABS: Array<{ tab: FreeshowTab; label: string }> = [
  { tab: 'shows', label: 'Bài hát' },
  { tab: 'media', label: 'Media' },
  { tab: 'audio', label: 'Âm thanh' },
]

/**
 * Bảng slide của kiểu "Máy này" (Daniel chốt 26/12): xem hết slide của bài đang chọn, bấm slide nào chiếu slide đó, chọn bài khác, bắt đầu / dừng
 * chiếu, phóng to / thu nhỏ. Có cả trên điện thoại. Từ 29/12 cả 2 nút [PowerPoint] [FreeShow] lúc nào cũng có, không cần mở phần mềm nào: PowerPoint lấy bài
 * trong thư mục, FreeShow đang tắt thì phần mềm tự đọc file bài hát rồi tự chiếu. Ban đầu theo phần mềm đang chiếu.
 */
export function SlideDeckPanel({ lyrics, isMainPc }: { lyrics: LyricsState; isMainPc: boolean }) {
  const { front, freeshowApi, ownShow, music } = lyrics.local
  const [picked, setPicked] = useState<ProjectorApp | null>(null)
  const [tab, setTab] = useState<FreeshowTab>('shows')
  const size = useSlideColumns()
  const app = picked ?? front ?? 'powerpoint'
  /** FreeShow đang mở mà chưa bật API thì chỉ có khung chỉnh (AppDeck lo). */
  const usable = app === 'freeshow' && (ownShow || freeshowApi === 'on')
  const filesTab = usable && tab !== 'shows' ? tab : null
  const folder = <FolderButton key={app} app={app} isMainPc={isMainPc} />

  return (
    <section className="flex flex-wrap items-center gap-2" aria-label="Bảng slide">
      <div className="grid grid-cols-2 gap-1 max-sm:w-full" role="group" aria-label="Xem slide của phần mềm nào">
        {APPS.map((value) => (
          <Button key={value} variant={value === app ? 'secondary' : 'ghost'} aria-pressed={value === app} className="h-10 border px-3 font-semibold" onClick={() => setPicked(value)}>
            {APP_LABEL[value]}
            {value === front && <span className="size-2 rounded-full bg-red-600" title="Đang chiếu" />}
          </Button>
        ))}
      </div>
      {usable && (
        <div className="flex gap-1 max-sm:w-full" role="group" aria-label="Phần của FreeShow">
          {FREESHOW_TABS.map(({ tab: value, label }) => (
            <Button key={value} variant={value === tab ? 'default' : 'outline'} aria-pressed={value === tab} className="h-10 px-3 max-sm:flex-1 desk:h-8 desk:text-[13px]" onClick={() => setTab(value)}>
              {label}
            </Button>
          ))}
        </div>
      )}
      {filesTab ? (
        <>
          {folder}
          {filesTab === 'media' && <SlideSizeControl canZoomIn={size.canZoomIn} canZoomOut={size.canZoomOut} onZoom={size.zoom} />}
          <FreeshowFiles tab={filesTab} music={music} columns={size.columns} />
        </>
      ) : (
        <AppDeck key={app} app={app} lyrics={lyrics} size={size} folder={folder} />
      )}
    </section>
  )
}
