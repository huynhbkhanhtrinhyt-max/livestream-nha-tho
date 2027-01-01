import type { MachinePower } from '@shared/protocol'
import { SwitchField } from './SwitchField'

const LEVEL = { 720: 'HD (720p)', 1080: 'Full HD (1080p)' } as const

/** Tự giảm video nặng cho máy chạy mượt (Daniel yêu cầu 31/12: xem cấu hình máy rồi giảm, có nút bật / tắt; mặc định Bật). */
export function LightVideosField({ value, machine, onChange }: { value: boolean; machine: MachinePower | null; onChange: (on: boolean) => void }) {
  return (
    <SwitchField title="Tự giảm video nặng cho máy mượt" value={value} onChange={onChange}>
      <p>
        {value
          ? `Nên để Bật. Video 4K, 2K tự có thêm bản ${LEVEL[machine?.videoHeight ?? 1080]} để chiếu, file gốc giữ nguyên. TV chỉ nhận Full HD nên không mờ đi.`
          : 'Luôn chiếu file gốc. Video 4K có thể bị giật, chạy chậm. Đang phát thì có tác dụng từ lần thêm video sau.'}
      </p>
    </SwitchField>
  )
}
