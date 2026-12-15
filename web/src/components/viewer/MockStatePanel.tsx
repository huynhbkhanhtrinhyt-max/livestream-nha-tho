import { useState } from 'react'
import { PHONE_PORTRAIT_QUERY } from '@/hooks/useMediaQuery'

export type MockAction = 'join' | 'connecting' | 'playing' | 'standby' | 'unsupported' | 'ticker'

const ACTIONS: Array<{ action: MockAction; label: string }> = [
  { action: 'join', label: 'Màn nhập tên' },
  { action: 'connecting', label: 'Đang kết nối' },
  { action: 'playing', label: 'Đang phát' },
  { action: 'standby', label: 'Màn chờ' },
  { action: 'unsupported', label: 'Không hỗ trợ' },
  { action: 'ticker', label: 'Hiện chữ chạy mẫu' },
]

/** Bảng nút giả lập, CHỈ hiện khi xem giao diện bằng dữ liệu giả (ẩn bằng ?clean=1). Bấm tiêu đề để thu gọn. */
export function MockStatePanel({ onAction }: { onAction: (action: MockAction) => void }) {
  // Điện thoại dọc: thu gọn sẵn để không che nút của màn hình xem
  const [open, setOpen] = useState(() => !window.matchMedia(PHONE_PORTRAIT_QUERY).matches)
  return (
    <div className="fixed right-3 bottom-3 z-50 max-w-xs rounded-lg bg-white/90 p-2 text-xs text-zinc-900 shadow-lg">
      <button type="button" className="font-semibold" onClick={() => setOpen((o) => !o)}>
        Giả lập (chỉ khi xem bằng dữ liệu giả) {open ? '▾' : '▸'}
      </button>
      {open && (
        <div className="mt-1 flex flex-wrap gap-1">
          {ACTIONS.map(({ action, label }) => (
            <button
              key={action}
              type="button"
              onClick={() => onAction(action)}
              className="rounded border border-zinc-300 bg-white px-2 py-1 hover:bg-zinc-100"
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
