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
const FREESHOW_TABS: Array<{ tab: FreeshowTab; label: string }> = [
  { tab: 'shows', label: 'Bài hát' },
  { tab: 'media', label: 'Media' },
  { tab: 'audio', label: 'Âm thanh' },
]

/**
 * Bảng slide của kiểu "Máy này" (Daniel chốt 26/12): xem hết slide của bài đang chọn, bấm slide nào chiếu slide đó, chọn bài khác, bắt đầu / dừng
 * chiếu, phóng to / thu nhỏ. Có cả trên điện thoại. Từ 29/12 PowerPoint lấy bài trong thư mục nên lúc nào cũng có, không cần mở PowerPoint; FreeShow (khi
 * đang mở) có thêm Media và Âm thanh. Ban đầu theo phần mềm đang chiếu.
 */
export function SlideDeckPanel({ lyrics, isMainPc }: { lyrics: LyricsState; isMainPc: boolean }) {
  const { openApps, front, freeshowApi, music } = lyrics.local
  const [picked, setPicked] = useState<ProjectorApp | null>(null)
  const [tab, setTab] = useState<FreeshowTab>('shows')
  const size = useSlideColumns()
  const apps: ProjectorApp[] = openApps.includes('freeshow') ? ['powerpoint', 'freeshow'] : ['powerpoint']
  const app = picked && apps.includes(picked) ? picked : front && apps.includes(front) ? front : apps[0]
  /** Chưa bật API của FreeShow thì chỉ có khung chỉnh (AppDeck lo). */
  const filesTab = app === 'freeshow' && freeshowApi === 'on' && tab !== 'shows' ? tab : null
  const folder = <FolderButton key={app} app={app} isMainPc={isMainPc} />

  return (
    <section className="flex flex-wrap items-center gap-2" aria-label="Bảng slide">
      {apps.length > 1 && (
        <div className="grid grid-cols-2 gap-1 max-sm:w-full" role="group" aria-label="Xem slide của phần mềm nào">
          {apps.map((value) => (
            <Button key={value} variant={value === app ? 'secondary' : 'ghost'} aria-pressed={value === app} className="h-10 border px-3 font-semibold" onClick={() => setPicked(value)}>
              {APP_LABEL[value]}
              {value === front && <span className="size-2 rounded-full bg-red-600" title="Đang chiếu" />}
            </Button>
          ))}
        </div>
      )}
      {app === 'freeshow' && freeshowApi === 'on' && (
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
