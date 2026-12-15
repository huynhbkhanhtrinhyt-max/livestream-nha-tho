import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { Dashboard, ObsStatus, PlayerState } from '@shared/protocol'
import { Card, CardContent } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatBitrate, formatClock } from '@/lib/format'
import { cn } from '@/lib/utils'

const OBS_LABEL: Record<ObsStatus, string> = {
  off: 'Chưa mở',
  starting: 'Đang mở / đang kết nối',
  ready: 'Đã kết nối',
  error: 'Lỗi kết nối',
}

const STATE_LABEL: Record<PlayerState, string> = {
  idle: 'Chưa bấm xem',
  connecting: 'Đang kết nối',
  playing: 'Đang xem',
  offline: 'Màn chờ',
  error: 'Lỗi, đang thử lại',
  unsupported: 'Không xem được',
}

/** Số liệu kỹ thuật cho người rành máy, mặc định thu gọn. */
export function TechDetails({ dashboard }: { dashboard: Dashboard }) {
  const [open, setOpen] = useState(false)
  const { obs, stream, viewers, restream, internet } = dashboard
  const rows: Array<[string, string]> = [
    ['OBS', OBS_LABEL[obs.status]],
    ['Lỗi OBS', obs.problem ?? '—'],
    ['Máy chủ hình (MediaMTX)', stream.mediamtxUp ? 'Đang chạy' : 'Không chạy'],
    ['Máy chủ nhận hình', stream.online ? 'Có' : 'Không'],
    ['Bitrate', stream.online ? formatBitrate(stream.bitrateKbps) : '—'],
    ['Số kết nối tới máy chủ', String(stream.readers)],
    ['Internet', internet],
    ['Lỗi Facebook', restream.facebook.lastError ?? '—'],
    ['Lỗi YouTube', restream.youtube.lastError ?? '—'],
  ]

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card className="py-0">
        <CollapsibleTrigger className="flex w-full items-center justify-between px-6 py-4 text-sm font-medium text-muted-foreground hover:text-foreground">
          Chi tiết kỹ thuật
          <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="space-y-4 pb-6">
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {rows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b py-1">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-right font-mono text-xs break-all">{value}</dd>
                </div>
              ))}
            </dl>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tên</TableHead>
                  <TableHead>Loại máy</TableHead>
                  <TableHead>Cách phát</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Kết nối lúc</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {viewers.map((v) => (
                  <TableRow key={`${v.tvId}-${v.connectedAt}`}>
                    <TableCell className="font-medium">{v.tvName}</TableCell>
                    <TableCell>{v.device.label}</TableCell>
                    <TableCell className="uppercase">{v.playback}</TableCell>
                    <TableCell>{STATE_LABEL[v.state]}</TableCell>
                    <TableCell>{formatClock(v.connectedAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  )
}
