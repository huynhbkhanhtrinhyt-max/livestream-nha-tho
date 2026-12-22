import type { ReactNode } from 'react'
import type { HdmiLyricsMethod as Method } from '@shared/protocol'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const METHODS: Array<{ method: Method; label: string }> = [
  { method: 'network', label: 'Chữ qua mạng' },
  { method: 'luma', label: 'Lọc chữ trắng' },
  { method: 'ocr', label: 'Đọc chữ trên hình' },
]

interface Props {
  method: Method
  disabled: boolean
  onChange: (method: Method) => void
  /** Chữ đọc được lần gần nhất (cách "đọc chữ"); null = chưa đọc. */
  ocrText: string | null
  /** Cách "chữ qua mạng": bảng máy gửi chữ. */
  children?: ReactNode
}

/** Lời tự động khi chiếu qua HDMI: 3 cách lấy chữ (Daniel chọn 21/12). Giải thích từng cách nằm trong dấu ? của thẻ. */
export function HdmiLyricsMethod({ method, disabled, onChange, ocrText, children }: Props) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Lấy chữ bằng:</span>
        <Select value={method} disabled={disabled} onValueChange={(next) => onChange(next as Method)}>
          <SelectTrigger className="h-10 min-w-48 flex-1 sm:flex-none" aria-label="Cách lấy chữ cho Lời tự động">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {METHODS.map((m) => (
              <SelectItem key={m.method} value={m.method}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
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
