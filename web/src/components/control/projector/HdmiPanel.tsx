import type { ReactNode } from 'react'
import type { HdmiSettingsPatch, HdmiState } from '@shared/protocol'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { ConnectionNote } from '../ConnectionNote'
import { ProjectorOptions } from './ProjectorOptions'

interface Props {
  hdmi: HdmiState
  obsReady: boolean
  /** Bảng máy gửi chữ cho Lời tự động (chữ luôn lấy qua mạng nội bộ). */
  networkText: ReactNode
}

/**
 * Kiểu nhận slide qua dây HDMI (Daniel chốt 21/12, gọn lại 24/12): chọn cách hiện trước. Cửa sổ nhỏ / Toàn màn hình mới hiện ô chọn
 * nguồn OBS là hình HDMI (chỉnh thẳng trong OBS nên gần như không trễ); Lời tự động thì chỉ hiện bảng máy gửi chữ qua mạng.
 */
export function HdmiPanel({ hdmi, obsReady, networkText }: Props) {
  const { busy, run } = useRunAction()
  const { settings, inputs, problem } = hdmi
  const noInput = settings.inputName === null
  const change = (patch: HdmiSettingsPatch, done?: string) => {
    const needsInput = noInput && (patch.mode === 'window' || patch.mode === 'full')
    const message = needsInput ? 'Chọn tiếp nguồn ở ô "Hình HDMI trong OBS"' : done
    void run('hdmi', async () => void (await controlService.updateHdmi(patch)), message)
  }

  return (
    <div className="space-y-3">
      <ProjectorOptions settings={settings} disabled={busy !== null} onChange={change}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">Hình HDMI trong OBS:</span>
          <Select
            value={settings.inputName ?? ''}
            onValueChange={(inputName) => change({ inputName }, `Hình HDMI: ${inputName}`)}
            disabled={!obsReady || busy !== null || inputs.length === 0}
          >
            <SelectTrigger className="h-10 desk:h-8 min-w-56 flex-1 bg-background sm:flex-none" aria-label="Chọn nguồn OBS là hình HDMI">
              <SelectValue placeholder="Chọn nguồn OBS" />
            </SelectTrigger>
            <SelectContent>
              {inputs.map((input) => (
                <SelectItem key={input.name} value={input.name}>
                  {input.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!obsReady && <p className="text-sm text-muted-foreground">Mở OBS để chọn nguồn HDMI.</p>}
        {obsReady && noInput && <p className="text-sm text-amber-700 dark:text-amber-400">Chưa chọn hình HDMI. Xem cách làm ở dấu ? đầu thẻ.</p>}
      </ProjectorOptions>
      {problem && <ConnectionNote tone="lost">{problem}</ConnectionNote>}
      {settings.mode === 'lyrics' && networkText}
    </div>
  )
}
