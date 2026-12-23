import type { LensLimits } from '@/lib/cameraLenses'

/** Số liệu điện thoại báo cho từng ống kính: chụp màn hình gửi người kỹ thuật khi thắc mắc vì sao không có mức 60 / 4K. */
export function CameraLimits({ lenses }: { lenses: LensLimits[] }) {
  return (
    <details className="rounded-lg bg-zinc-900 p-3 text-sm text-zinc-400">
      <summary className="cursor-pointer">Chi tiết kỹ thuật</summary>
      {lenses.length === 0 && <p className="mt-2">Trình duyệt này không cho đọc giới hạn của từng ống kính.</p>}
      <ul className="mt-2 space-y-1">
        {lenses.map((lens) => (
          <li key={lens.value}>
            {lens.label}: tối đa {lens.maxWidth ?? '?'}×{lens.maxHeight ?? '?'} · {lens.maxRate ? Math.round(lens.maxRate) : '?'} hình/giây
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs break-words text-zinc-500">{navigator.userAgent}</p>
    </details>
  )
}
