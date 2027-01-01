import { useState } from 'react'
import { POWERPOINT_FILE_PATH, type SlideSource } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { CopyButton } from '../CopyButton'
import { HoverHelp } from '../HoverHelp'
import { HelpStep, ModeGuide } from './HelpStep'
import { LocalSteps } from './LocalSteps'

type SlideApp = 'freeshow' | 'powerpoint'
const APPS: Array<{ app: SlideApp; label: string }> = [
  { app: 'freeshow', label: 'FreeShow' },
  { app: 'powerpoint', label: 'PowerPoint' },
]

function HdmiSteps() {
  return (
    <ol className="space-y-3">
      <HelpStep n={1} title="Cắm dây">
        <p>Laptop slide → bộ chia HDMI → card thu HDMI → cổng USB máy chính.</p>
      </HelpStep>
      <HelpStep n={2} title="Thêm card thu vào OBS (chỉ làm lần đầu)">
        <p>OBS: Sources (Nguồn) → + → Video Capture Device → ô Device (Thiết bị) chọn card thu, tên kiểu "USB Video" → OK.</p>
        <p>Xong bấm hình con mắt để ẩn nguồn đó, không thì nó che camera.</p>
        <p>Đừng chọn webcam. Đừng dùng Image Slide Show: nó không nhận hình HDMI.</p>
      </HelpStep>
      <HelpStep n={3} title="Chọn cách hiện lên hình">
        <ModeGuide />
        <p>Cửa sổ nhỏ / Toàn màn hình: chọn nguồn vừa thêm ở ô "Hình HDMI trong OBS". Các cảnh "_HDMI …" trong OBS do phần mềm tự thêm, không cần đụng tới.</p>
        <p>Lời tự động: chữ lấy qua mạng nội bộ nên laptop slide phải cùng wifi (bấm Mạng nội bộ rồi xem lại dấu ? để biết cách nối).</p>
      </HelpStep>
    </ol>
  )
}

function NetworkSteps({ lanUrl }: { lanUrl: string }) {
  const [app, setApp] = useState<SlideApp>('freeshow')
  const downloadUrl = `${lanUrl}${POWERPOINT_FILE_PATH}`

  return (
    <ol className="space-y-3">
      <HelpStep n={1} title="Nối laptop slide (cùng wifi với máy chính)">
        <div className="flex gap-2 py-1" role="group" aria-label="Phần mềm trình chiếu">
          {APPS.map((a) => (
            <Button key={a.app} variant={app === a.app ? 'default' : 'outline'} aria-pressed={app === a.app} className="h-10 desk:h-8 flex-1" onClick={() => setApp(a.app)}>
              {a.label}
            </Button>
          ))}
        </div>
        {app === 'freeshow' ? (
          <>
            <p>Mở FreeShow, vào tab Stage: cần có 1 màn hình Stage không đặt mật khẩu.</p>
            <p>Bấm nút "Tìm máy" trên thẻ này. Không bấm thì máy cũng tự tìm mỗi phút.</p>
          </>
        ) : (
          <>
            <p>Mở link này trên laptop slide, tải về rồi bấm đúp Live-PowerPoint.cmd. Lần đầu nhập mã PIN.</p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 rounded bg-muted px-2 py-1 text-xs break-all">{downloadUrl}</code>
              <CopyButton text={downloadUrl} small />
            </div>
          </>
        )}
      </HelpStep>
      <HelpStep n={2} title="Chọn máy lên hình">
        <p>Bấm vào dòng của máy đó trong bảng. Đúng là dòng đó có chữ "Đang chọn".</p>
      </HelpStep>
      <HelpStep n={3} title="Chọn cách hiện lên hình">
        <ModeGuide />
        <p>Chọn khác Tắt thì dòng của máy đó đổi thành chữ đỏ LÊN HÌNH. Mỗi máy nhớ cách hiện riêng.</p>
      </HelpStep>
    </ol>
  )
}

const TITLE: Record<SlideSource, string> = {
  local: 'Chiếu slide ngay trên máy chính',
  hdmi: 'Đưa slide lên hình qua dây HDMI',
  network: 'Đưa slide lên hình qua mạng nội bộ',
}

/** Mọi hướng dẫn của thẻ Thiết bị trình chiếu, theo từng bước của kiểu nhận slide đang chọn (Daniel chốt 22/12). */
export function ProjectorHelp({ source, lanUrl }: { source: SlideSource; lanUrl: string }) {
  return (
    <HoverHelp label="Hướng dẫn thiết bị trình chiếu">
      <div className="space-y-3 text-sm">
        <p className="font-semibold">{TITLE[source]}</p>
        {source === 'local' && <LocalSteps />}
        {source === 'hdmi' && <HdmiSteps />}
        {source === 'network' && <NetworkSteps lanUrl={lanUrl} />}
      </div>
    </HoverHelp>
  )
}
