import { POWERPOINT_FILE_PATH } from '@shared/protocol'
import { CopyButton } from '../CopyButton'

/**
 * Note cuối thẻ Thiết bị trình chiếu, có ở cả 2 kiểu Dây HDMI và Mạng nội bộ (câu chữ + cỡ nhỏ, in nghiêng: Daniel chốt 24/12):
 * FreeShow tự nhận lời, PowerPoint phải mở thêm Live PowerPoint.
 */
export function SlideAppNote({ lanUrl }: { lanUrl: string }) {
  const url = `${lanUrl}${POWERPOINT_FILE_PATH}`
  return (
    <div className="text-[13px] leading-snug text-muted-foreground italic">
      <p className="font-medium">Note:</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>Chiếu bằng FreeShow: tự nhận lời qua mạng nội bộ, không cần mở Live PowerPoint.</li>
        <li>
          Chiếu bằng PowerPoint: dùng mạng nội bộ và mở Live PowerPoint trên laptop trình chiếu. Tải ở link:
          <span className="flex flex-wrap items-center gap-x-2">
            <span className="break-all">{url}</span>
            <CopyButton text={url} small className="not-italic" />
          </span>
        </li>
      </ul>
    </div>
  )
}
