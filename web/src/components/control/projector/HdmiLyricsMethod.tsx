import type { ReactNode } from 'react'
import type { HdmiLyricsMethod as Method } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const METHODS: Array<{ method: Method; label: string; hint: string }> = [
  {
    method: 'network',
    label: 'Chữ qua mạng',
    hint: 'Lấy chữ từ FreeShow / PowerPoint qua mạng như trước, nhưng chỉ lấy chữ (rất nhẹ). Máy trình chiếu vẫn phải nối mạng.',
  },
  {
    method: 'luma',
    label: 'Lọc chữ trắng',
    hint: 'OBS giữ phần chữ sáng của slide, bỏ nền tối, đặt thành dải dưới màn hình. Chỉ đẹp khi slide là chữ trắng trên nền tối trơn.',
  },
  {
    method: 'ocr',
    label: 'Đọc chữ trên hình',
    hint: 'Máy live tự đọc chữ trong hình HDMI, khoảng 1 giây sau khi đổi slide. Có thể sai dấu ở chữ nhỏ hoặc nền rối.',
  },
]

interface Props {
  method: Method
  disabled: boolean
  onChange: (method: Method) => void
  /** Chữ đọc được lần gần nhất (cách "đọc chữ"); null = chưa đọc. */
  ocrText: string | null
  /** Cách "chữ qua mạng": bảng máy gửi chữ + cách thêm máy. */
  children?: ReactNode
}

/** Lời tự động khi chiếu qua HDMI: 3 cách lấy chữ để người vận hành thử cách nào tốt nhất (Daniel chọn 21/12). */
export function HdmiLyricsMethod({ method, disabled, onChange, ocrText, children }: Props) {
  const current = METHODS.find((m) => m.method === method) ?? METHODS[0]

  return (
    <div className="space-y-2 rounded-md border p-3">
      <p className="text-sm font-medium">Lời tự động lấy chữ bằng (thử cách nào tốt nhất):</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="group" aria-label="Cách lấy chữ">
        {METHODS.map((m) => (
          <Button
            key={m.method}
            variant="outline"
            aria-pressed={method === m.method}
            className={cn('h-10 text-sm font-semibold', method === m.method && 'bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white')}
            disabled={disabled}
            onClick={() => m.method !== method && onChange(m.method)}
          >
            {m.label}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{current.hint}</p>
      {method === 'network' && children}
      {method === 'ocr' && (
        <p className="rounded-md bg-muted/50 p-2 text-sm">
          <span className="text-muted-foreground">Chữ đọc được: </span>
          {ocrText === null ? (
            <span className="text-muted-foreground">đang chờ slide…</span>
          ) : ocrText === '' ? (
            <span className="text-muted-foreground">slide này không có chữ (ẩn)</span>
          ) : (
            <span className="whitespace-pre-line">{ocrText}</span>
          )}
        </p>
      )}
    </div>
  )
}
