import type { ReactNode } from 'react'

/** 1 bước đánh số trong hướng dẫn của thẻ Thiết bị trình chiếu. */
export function HelpStep({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{n}</span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-medium">{title}</p>
        <div className="space-y-1 text-muted-foreground">{children}</div>
      </div>
    </li>
  )
}

export function ModeGuide() {
  return (
    <ul className="list-disc space-y-0.5 pl-4">
      <li>Tắt: chỉ thấy camera.</li>
      <li>Lời tự động: lời bài hát ở dải dưới màn hình.</li>
      <li>Cửa sổ nhỏ: slide ở 1 góc, chọn được vị trí và cỡ.</li>
      <li>Toàn màn hình: slide phủ kín.</li>
      <li>Xoá nền xanh lá: slide phải làm nền xanh lá, phần xanh sẽ trong suốt.</li>
    </ul>
  )
}
