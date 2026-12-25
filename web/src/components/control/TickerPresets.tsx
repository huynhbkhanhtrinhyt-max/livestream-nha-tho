import { useState } from 'react'
import { X } from 'lucide-react'
import type { TickerPreset } from '@shared/protocol'
import { Label } from '@/components/ui/label'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { ConfirmDialog } from './ConfirmDialog'

interface Props {
  presets: TickerPreset[]
  /** Bấm 1 câu: đưa câu đó vào ô Nội dung. */
  onPick: (text: string) => void
}

/**
 * Câu có sẵn (Daniel chọn 16/12): mỗi câu là 1 nút, bấm là vào ô Nội dung; ✕ để xoá (có hỏi lại).
 * Danh sách lưu trên máy chính nên máy tính và điện thoại thấy giống nhau.
 */
export function TickerPresets({ presets, onPick }: Props) {
  const [removing, setRemoving] = useState<TickerPreset | null>(null)
  const { busy, run } = useRunAction()

  return (
    <div className="space-y-2">
      <Label>Câu có sẵn (bấm để chọn)</Label>
      {presets.length === 0 ? (
        <p className="text-sm text-muted-foreground">Chưa có câu nào. Gõ câu vào ô Nội dung rồi bấm "Lưu thành câu có sẵn".</p>
      ) : (
        <ul className="space-y-2">
          {presets.map((preset) => (
            <li key={preset.id} className="flex items-stretch overflow-hidden rounded-md border bg-background">
              <button
                type="button"
                className="min-h-10 flex-1 px-3 py-2 text-left text-sm hover:bg-muted"
                onClick={() => onPick(preset.text)}
              >
                {preset.text}
              </button>
              <button
                type="button"
                aria-label={`Xoá câu: ${preset.text}`}
                className="flex w-10 shrink-0 items-center justify-center border-l text-muted-foreground hover:bg-muted hover:text-red-600 dark:hover:text-red-400"
                disabled={busy !== null}
                onClick={() => setRemoving(preset)}
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Xoá câu có sẵn này?"
        description={`“${removing?.text ?? ''}”. Máy tính và điện thoại đều mất câu này.`}
        confirmLabel="Xoá câu"
        onConfirm={() => {
          const target = removing
          if (target) void run('remove', async () => void (await controlService.removeTickerPreset(target.id)), 'Đã xoá câu')
        }}
      />
    </div>
  )
}
