import type { TransitionKind } from '@shared/protocol'
import { SwitchField } from './SwitchField'

/** Kiểu chuyển hình khi đổi cảnh và đổi nguồn (Daniel chốt 22/12: mặc định mờ dần, nằm trong Cài đặt cho gọn trang). Tắt = cắt ngay. */
export function TransitionField({ value, onChange }: { value: TransitionKind; onChange: (kind: TransitionKind) => void }) {
  return (
    <SwitchField title="Mờ dần khi chuyển hình" value={value === 'fade'} onChange={(on) => onChange(on ? 'fade' : 'cut')}>
      <p>{value === 'fade' ? 'Đổi cảnh hoặc đổi nguồn: hình cũ tan sang hình mới trong 0,3 giây. Không dùng cho slide.' : 'Đổi cảnh hoặc đổi nguồn: cắt ngay sang hình mới. Không dùng cho slide.'}</p>
    </SwitchField>
  )
}
