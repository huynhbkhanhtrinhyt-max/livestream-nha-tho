import { CheckCircle2, XCircle } from 'lucide-react'
import type { DeviceInfo } from '@shared/protocol'
import { choosePlayback } from '@/lib/detectDevice'
import { cn } from '@/lib/utils'

const VERDICT = {
  webrtc: { text: 'Thiết bị này xem được bằng WebRTC (nhanh nhất, trễ dưới 1 giây)', className: 'bg-green-900/50 text-green-200' },
  hls: { text: 'Thiết bị này xem được bằng HLS (trễ khoảng 5 giây)', className: 'bg-amber-900/50 text-amber-200' },
  none: { text: 'Thiết bị này không xem được, hãy dùng laptop + dây HDMI', className: 'bg-red-900/50 text-red-200' },
}

function Mark({ ok }: { ok: boolean }) {
  return ok ? (
    <span className="flex items-center gap-2 text-green-400">
      <CheckCircle2 className="size-8" /> Có
    </span>
  ) : (
    <span className="flex items-center gap-2 text-red-400">
      <XCircle className="size-8" /> Không
    </span>
  )
}

/** Danh sách kiểm tra chữ to cho màn hình TV. */
export function CheckList({ device }: { device: DeviceInfo }) {
  const verdict = VERDICT[choosePlayback(device)]
  const rows = [
    { label: 'Loại thiết bị', value: <span>{device.label}</span> },
    { label: 'Màn hình', value: <span className="tabular-nums">{device.screen}</span> },
    { label: 'Xem nhanh (WebRTC)', value: <Mark ok={device.webrtc} /> },
    { label: 'HLS có sẵn', value: <Mark ok={device.hlsNative} /> },
    { label: 'HLS qua trình duyệt (MSE)', value: <Mark ok={device.mse} /> },
  ]
  return (
    <section className="space-y-4">
      <p className={cn('rounded-2xl px-6 py-4 text-2xl font-semibold', verdict.className)}>{verdict.text}</p>
      <dl className="divide-y divide-white/10 rounded-2xl bg-white/5 text-2xl">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-6 px-6 py-4">
            <dt className="text-zinc-400">{row.label}</dt>
            <dd className="font-semibold">{row.value}</dd>
          </div>
        ))}
        <div className="space-y-2 px-6 py-4">
          <dt className="text-zinc-400">Chuỗi nhận dạng trình duyệt (User-Agent)</dt>
          <dd className="font-mono text-base break-all text-zinc-300">{device.ua}</dd>
        </div>
      </dl>
    </section>
  )
}
