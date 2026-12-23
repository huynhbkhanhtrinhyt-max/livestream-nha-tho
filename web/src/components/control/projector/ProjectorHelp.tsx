import { useState, type ReactNode } from 'react'
import type { SlideSource } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { CopyButton } from '../CopyButton'
import { HoverHelp } from '../HoverHelp'

type SlideApp = 'freeshow' | 'powerpoint'
const APPS: Array<{ app: SlideApp; label: string }> = [
  { app: 'freeshow', label: 'FreeShow' },
  { app: 'powerpoint', label: 'PowerPoint' },
]

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white">{n}</span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-medium">{title}</p>
        <div className="space-y-1 text-muted-foreground">{children}</div>
      </div>
    </li>
  )
}

function ModeGuide() {
  return (
    <ul className="list-disc space-y-0.5 pl-4">
      <li>Tắt: chỉ thấy camera.</li>
      <li>Lời tự động: lời bài hát ở dải dưới màn hình.</li>
      <li>Cửa sổ nhỏ: slide ở 1 góc, chọn được vị trí và cỡ.</li>
      <li>Toàn màn hình: slide phủ kín.</li>
      <li>Xoá nền xanh lá: slide phải làm nền xanh lá, phần xanh sẽ trong suốt.</li>
    </ul>
  )
}

function HdmiSteps() {
  return (
    <ol className="space-y-3">
      <Step n={1} title="Cắm dây">
        <p>Laptop slide → bộ chia HDMI → card thu HDMI → cổng USB máy chính.</p>
      </Step>
      <Step n={2} title="Thêm card thu vào OBS (chỉ làm lần đầu)">
        <p>OBS: Sources (Nguồn) → + → Video Capture Device → ô Device (Thiết bị) chọn card thu, tên kiểu "USB Video" → OK.</p>
        <p>Xong bấm hình con mắt để ẩn nguồn đó, không thì nó che camera.</p>
        <p>Đừng chọn webcam. Đừng dùng Image Slide Show: nó không nhận hình HDMI.</p>
      </Step>
      <Step n={3} title="Chọn nguồn vừa thêm">
        <p>Bấm ô "Hình HDMI trong OBS" trên thẻ này. Các cảnh "_HDMI …" trong OBS do phần mềm tự thêm, không cần đụng tới.</p>
      </Step>
      <Step n={4} title="Chọn cách hiện lên hình">
        <ModeGuide />
        <p>Lời tự động lấy chữ bằng:</p>
        <ul className="list-disc space-y-0.5 pl-4">
          <li>Chữ qua mạng: lấy từ FreeShow / PowerPoint, laptop slide phải cùng wifi (bấm Mạng nội bộ rồi xem lại dấu ? để biết cách nối).</li>
          <li>Đọc chữ trên hình: dùng khi không nối mạng được; chậm khoảng 1 giây, có thể sai dấu vài chữ.</li>
        </ul>
      </Step>
    </ol>
  )
}

function NetworkSteps({ lanUrl }: { lanUrl: string }) {
  const [app, setApp] = useState<SlideApp>('freeshow')
  const downloadUrl = `${lanUrl}/gui-loi-bai-hat.cmd`

  return (
    <ol className="space-y-3">
      <Step n={1} title="Nối laptop slide (cùng wifi với máy chính)">
        <div className="flex gap-2 py-1" role="group" aria-label="Phần mềm trình chiếu">
          {APPS.map((a) => (
            <Button key={a.app} variant={app === a.app ? 'default' : 'outline'} aria-pressed={app === a.app} className="h-10 flex-1" onClick={() => setApp(a.app)}>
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
            <p>Mở link này trên laptop slide, tải về rồi bấm đúp file vừa tải. Lần đầu nhập mã PIN.</p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 rounded bg-muted px-2 py-1 text-xs break-all">{downloadUrl}</code>
              <CopyButton text={downloadUrl} small />
            </div>
          </>
        )}
      </Step>
      <Step n={2} title="Chọn máy lên hình">
        <p>Bấm vào dòng của máy đó trong bảng. Đúng là dòng đó có chữ "Đang chọn".</p>
      </Step>
      <Step n={3} title="Chọn cách hiện lên hình">
        <ModeGuide />
        <p>Chọn khác Tắt thì dòng của máy đó đổi thành chữ đỏ LÊN HÌNH. Mỗi máy nhớ cách hiện riêng.</p>
      </Step>
    </ol>
  )
}

/** Mọi hướng dẫn của thẻ Thiết bị trình chiếu, theo từng bước của kiểu nhận slide đang chọn (Daniel chốt 22/12). */
export function ProjectorHelp({ source, lanUrl }: { source: SlideSource; lanUrl: string }) {
  return (
    <HoverHelp label="Hướng dẫn thiết bị trình chiếu">
      <div className="space-y-3 text-sm">
        <p className="font-semibold">{source === 'hdmi' ? 'Đưa slide lên hình qua dây HDMI' : 'Đưa slide lên hình qua mạng nội bộ'}</p>
        {source === 'hdmi' ? <HdmiSteps /> : <NetworkSteps lanUrl={lanUrl} />}
      </div>
    </HoverHelp>
  )
}
