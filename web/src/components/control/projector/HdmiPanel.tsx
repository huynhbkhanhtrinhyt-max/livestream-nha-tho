import type { ReactNode } from 'react'
import type { HdmiSettingsPatch, HdmiState } from '@shared/protocol'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { ConnectionNote } from '../ConnectionNote'
import { HdmiLyricsMethod } from './HdmiLyricsMethod'
import { ProjectorOptions } from './ProjectorOptions'

interface Props {
  hdmi: HdmiState
  obsReady: boolean
  /** Bảng máy gửi chữ (cách Lời tự động "chữ qua mạng"). */
  networkText: ReactNode
}

/**
 * Kiểu nhận slide qua dây HDMI (Daniel chốt 21/12): chọn nguồn OBS là hình HDMI (card thu HDMI), cách hiện giống kiểu
 * mạng (Tắt · Lời tự động · Cửa sổ nhỏ · Toàn màn hình · Xoá nền xanh) nhưng chỉnh thẳng trong OBS nên gần như không trễ.
 */
export function HdmiPanel({ hdmi, obsReady, networkText }: Props) {
  const { busy, run } = useRunAction()
  const { settings, inputs, problem, ocrText } = hdmi
  const change = (patch: HdmiSettingsPatch, done?: string) =>
    void run('hdmi', async () => void (await controlService.updateHdmi(patch)), done)
  const noInput = settings.inputName === null

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Hình HDMI trong OBS:</span>
        <Select
          value={settings.inputName ?? ''}
          onValueChange={(inputName) => change({ inputName }, `Hình HDMI: ${inputName}`)}
          disabled={!obsReady || busy !== null || inputs.length === 0}
        >
          <SelectTrigger className="h-10 min-w-56 flex-1 sm:flex-none" aria-label="Chọn nguồn OBS là hình HDMI">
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
      {obsReady && noInput && (
        <p className="text-sm text-amber-700">
          Chọn nguồn là card thu HDMI. Chưa có thì thêm trong OBS: Sources (Nguồn) → + → Video Capture Device → ô Device (Thiết
          bị) chọn card thu (tên kiểu "USB Video"), không chọn webcam. Image Slide Show chỉ chiếu ảnh có sẵn, không nhận hình HDMI.
        </p>
      )}
      {problem && <ConnectionNote tone="lost">{problem}</ConnectionNote>}

      <ProjectorOptions
        name="hình HDMI"
        note="(chỉnh thẳng trong OBS, gần như không trễ)"
        settings={settings}
        disabled={busy !== null || noInput}
        onChange={change}
      />
      {settings.mode === 'lyrics' && (
        <HdmiLyricsMethod
          method={settings.lyricsMethod}
          disabled={busy !== null || noInput}
          ocrText={ocrText}
          onChange={(lyricsMethod) => change({ lyricsMethod })}
        >
          {networkText}
        </HdmiLyricsMethod>
      )}
    </div>
  )
}
