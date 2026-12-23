import { Link2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { fallbackPlayerUrl } from '@/config'
import { CopyButton } from './CopyButton'
import { LinkQrCode } from './LinkQrCode'

/** 1 link chung cho mọi máy xem live (gửi qua Zalo/tin nhắn) + mã QR để quét + link dự phòng. */
export function ShareLinkCard({ lanUrl }: { lanUrl: string }) {
  const fallback = fallbackPlayerUrl(lanUrl)
  return (
    <Card data-guide="link" className="gap-3 py-4">
      <CardContent className="flex gap-4">
        <div className="min-w-0 flex-1 space-y-3">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Link2 className="size-4" /> Link xem live cho máy khác
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <code className="flex-1 text-xl font-semibold whitespace-nowrap select-all">{lanUrl}</code>
            <CopyButton text={lanUrl} />
          </div>
          <p className="text-xs text-muted-foreground">
            Mở link → nhập tên thiết bị → bấm XEM LIVE. TV, laptop, điện thoại đều được, không cần cài gì.
          </p>
          {fallback && (
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <span>Link dự phòng (khi trang chính bị lỗi):</span>
              <code className="select-all">{fallback}</code>
              <CopyButton text={fallback} small />
            </div>
          )}
        </div>
        <LinkQrCode link={lanUrl} />
      </CardContent>
    </Card>
  )
}
