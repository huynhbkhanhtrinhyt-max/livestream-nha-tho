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
      {/* Điện thoại: link 1 hàng riêng, QR nằm cạnh phần hướng dẫn. Trước 24/12 QR đè lên link, đọc nhầm địa chỉ. */}
      <CardContent className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-3">
        <div className="col-span-2 space-y-3 sm:col-span-1">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Link2 className="size-4" /> Link xem live cho máy khác
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <code className="basis-full text-xl font-semibold break-all select-all sm:flex-1 sm:basis-auto">{lanUrl}</code>
            <CopyButton text={lanUrl} />
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <p className="text-xs text-muted-foreground">
            Mở link → nhập tên thiết bị → bấm XEM LIVE. TV, laptop, điện thoại đều được, không cần cài gì.
          </p>
          {fallback && (
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <span>Link dự phòng (khi link chính bị lỗi):</span>
              <code className="break-all select-all">{fallback}</code>
              <CopyButton text={fallback} small />
            </div>
          )}
        </div>
        <div className="sm:col-start-2 sm:row-span-2 sm:row-start-1">
          <LinkQrCode link={lanUrl} />
        </div>
      </CardContent>
    </Card>
  )
}
