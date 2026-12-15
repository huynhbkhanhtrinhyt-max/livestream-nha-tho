export type MockAction = 'picker' | 'not-started' | 'connecting' | 'playing' | 'standby' | 'unsupported' | 'ticker'

const ACTIONS: Array<{ action: MockAction; label: string }> = [
  { action: 'picker', label: 'Chọn tầng' },
  { action: 'not-started', label: 'Chưa bấm xem' },
  { action: 'connecting', label: 'Đang kết nối' },
  { action: 'playing', label: 'Đang phát' },
  { action: 'standby', label: 'Màn chờ' },
  { action: 'unsupported', label: 'Không hỗ trợ' },
  { action: 'ticker', label: 'Hiện chữ chạy mẫu' },
]

/** Bảng nút giả lập, CHỈ hiện khi xem giao diện bằng dữ liệu giả (ẩn bằng ?clean=1). */
export function MockStatePanel({ onAction }: { onAction: (action: MockAction) => void }) {
  return (
    <div className="fixed right-3 bottom-3 z-50 max-w-xs rounded-lg bg-white/90 p-2 text-xs text-zinc-900 shadow-lg">
      <p className="mb-1 font-semibold">Giả lập (chỉ khi xem bằng dữ liệu giả)</p>
      <div className="flex flex-wrap gap-1">
        {ACTIONS.map(({ action, label }) => (
          <button
            key={action}
            onClick={() => onAction(action)}
            className="rounded border border-zinc-300 bg-white px-2 py-1 hover:bg-zinc-100"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
