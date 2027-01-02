import { useState } from 'react'
import type { VoteBoard, VoteRow } from '@shared/protocol'
import { cn } from '@/lib/utils'
import { voteLayout, type VoteLayout } from './voteLayout'

interface Flash {
  way: 'up' | 'down'
  /** Đổi mỗi lần bấm để nền sáng lại từ đầu khi bấm dồn dập. */
  turn: number
}
/** Người vừa bị xoá: giữ lại 1 lúc cho mờ dần ở đúng chỗ cũ. */
interface Gone {
  row: VoteRow
  index: number
  layout: VoteLayout
}

const percentText = (percent: number): string => `${percent.toLocaleString('vi-VN')}%`

function Row({ row, index, layout, top, flash, gone = false, onGone }: { row: VoteRow; index: number; layout: VoteLayout; top: number; flash?: Flash; gone?: boolean; onGone?: () => void }) {
  const { x, y } = layout.place(index)
  const { columns, width, height, font } = layout
  const wide = columns <= 2
  const share = top > 0 ? row.votes / top : 0
  return (
    <div
      className={cn('absolute top-0 left-0 p-[0.25cqw] transition-transform duration-700 ease-in-out', flash && 'z-10', gone && 'vote-gone grayscale')}
      style={{ width: `${width}cqw`, height: `${height}cqw`, transform: `translate(${x}cqw, ${y}cqw)` }}
      onAnimationEnd={(event) => gone && event.target === event.currentTarget && onGone?.()}
    >
      <div
        className={cn(
          'relative flex size-full items-center gap-[1cqw] overflow-hidden rounded-[0.6cqw] border-[0.12cqw] border-slate-200 bg-slate-100 px-[1cqw] transition-colors duration-700',
          row.result === 'elected' && 'border-amber-600 bg-amber-300',
          row.result === 'tied' && 'outline-[0.25cqw] -outline-offset-[0.25cqw] outline-amber-600 outline-dashed',
        )}
        style={{ fontSize: `${font}cqw` }}
      >
        {flash && <span key={flash.turn} className={cn('vote-flash absolute inset-0', flash.way === 'up' ? 'bg-green-300' : 'bg-red-300')} />}
        {!wide && <span className={cn('absolute bottom-0 left-0 h-[0.3cqw] transition-[width] duration-700', row.result === 'elected' ? 'bg-slate-900/50' : 'bg-blue-700')} style={{ width: `${share * 100}%` }} />}
        <span className="relative w-[1.6em] shrink-0 text-center font-bold tabular-nums opacity-70">{row.rank}</span>
        <span className={cn('relative line-clamp-2 font-semibold wrap-anywhere', wide ? 'w-[46%] shrink-0' : 'min-w-0 flex-1')} style={{ lineHeight: 1.08 }}>
          {row.name}
        </span>
        {wide && (
          <span className="relative h-[38%] min-w-0 flex-1 overflow-hidden rounded-full bg-slate-900/10">
            <span className={cn('absolute inset-y-0 left-0 rounded-full transition-[width] duration-700', row.result === 'elected' ? 'bg-slate-900' : 'bg-blue-700')} style={{ width: `${share * 100}%` }} />
          </span>
        )}
        <span className="relative shrink-0 text-right leading-none">
          <span className="block min-w-[2em] text-[1.25em] font-bold tabular-nums">{row.votes}</span>
          {row.percent !== null && (
            <span className={cn('block text-[0.55em] font-semibold tabular-nums', row.majority ? (row.result === 'elected' ? 'text-slate-900' : 'text-green-800') : 'opacity-75')}>
              {row.majority && '✓ '}
              {percentText(row.percent)}
            </span>
          )}
        </span>
      </div>
    </div>
  )
}

/**
 * Bảng bầu cử trên máy chiếu + live (Daniel chốt 2/1/2027): ai nhiều phiếu trượt lên trên; cộng phiếu nền xanh, trừ phiếu nền đỏ rồi nhạt dần; xoá tên thì mờ
 * dần, các hàng dưới trượt lên. Chỉ để xem, không có nút nào. Nền trắng, thanh xanh dương (Daniel chốt 2/1/2027). Tự so với bảng trước nên trang vừa mở không chớp gì.
 */
export function VoteBoardView({ board }: { board: VoteBoard }) {
  const [seen, setSeen] = useState(board)
  const [flashes, setFlashes] = useState<Record<string, Flash>>({})
  const [gone, setGone] = useState<Gone[]>([])
  const layout = voteLayout(board.rows.length)

  if (seen !== board) {
    setSeen(board)
    const before = new Map(seen.rows.map((row, index) => [row.id, { row, index }]))
    const changed = board.rows.filter(({ id, votes }) => before.has(id) && before.get(id)!.row.votes !== votes)
    if (changed.length > 0) {
      setFlashes((old) => ({ ...old, ...Object.fromEntries(changed.map(({ id, votes }) => [id, { way: votes > before.get(id)!.row.votes ? 'up' : 'down', turn: (old[id]?.turn ?? 0) + 1 }])) }))
    }
    const left = [...before.values()].filter(({ row }) => !board.rows.some(({ id }) => id === row.id))
    // Hoàn tác xoá giữa chừng: người đó đã về lại bảng, bỏ bản mờ.
    setGone((old) => [...old.filter(({ row }) => !board.rows.some(({ id }) => id === row.id)), ...left.map((entry) => ({ ...entry, layout: voteLayout(seen.rows.length) }))])
  }

  const top = Math.max(0, ...board.rows.map(({ votes }) => votes))
  // Thứ tự trong trang phải cố định (theo mã), chỉ đổi chỗ bằng transform: xếp lại thẻ thật thì trình duyệt bỏ hiệu ứng trượt.
  const rows = board.rows.map((row, index) => ({ row, index })).sort((a, b) => (a.row.id < b.row.id ? -1 : 1))
  const tied = board.rows.some(({ result }) => result === 'tied')

  return (
    <div className="absolute inset-0 overflow-hidden bg-white text-slate-900">
      <h1 className="absolute inset-x-[4cqw] top-[2.2cqw] truncate text-center leading-[1.3] font-bold" style={{ fontSize: `${Math.min(4.2, 150 / board.title.length)}cqw` }}>
        {board.title}
      </h1>
      <span className="absolute top-[8cqw] left-1/2 h-[0.35cqw] w-[12cqw] -translate-x-1/2 rounded-full bg-blue-700" />
      {gone.map(({ row, index, layout: old }) => (
        <Row key={`xoa-${row.id}`} row={row} index={index} layout={old} top={top} gone onGone={() => setGone((list) => list.filter((entry) => entry.row.id !== row.id))} />
      ))}
      {rows.map(({ row, index }) => (
        <Row key={row.id} row={row} index={index} layout={layout} top={top} flash={flashes[row.id]} />
      ))}
      {board.rows.length === 0 && <p className="absolute inset-x-0 top-[24cqw] text-center text-[2.6cqw] opacity-70">Chưa có tên trong danh sách</p>}
      <p className="absolute inset-x-[4cqw] bottom-[1.1cqw] text-center text-[1.9cqw] font-medium">
        {board.finished ? 'Đã kiểm xong' : 'Đang kiểm phiếu'} · {board.total} phiếu bầu
        {board.ballots !== null && ` · ${board.ballots} lá phiếu hợp lệ`}
        {tied && <span className="text-amber-700"> · Khung vàng: bằng phiếu, cần biểu quyết lại</span>}
      </p>
    </div>
  )
}
