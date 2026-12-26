import { Link2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { fallbackPlayerUrl } from '@/config'
import { CopyButton } from './CopyButton'
import { LinkField } from './LinkField'
import { LinkQrCode } from './LinkQrCode'

/** 1 link chung cho mọi máy xem live (gửi qua Zalo/tin nhắn), nằm trong ô có biểu tượng sao chép (Daniel chốt 26/12) + mã QR để quét + link dự phòng. */
export function ShareLinkCard({ lanUrl }: { lanUrl: string }) {
  const fallback = fallbackPlayerUrl(lanUrl)
  return (
    <Card data-guide="link" className="gap-3 py-4">
      {/* Điện thoại: link 1 hàng riêng, QR nằm cạnh phần hướng dẫn. Trước 24/12 QR đè lên link, đọc nhầm địa chỉ. */}
      <CardContent className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-6 gap-y-2.5">
        <div className="col-span-2 space-y-2.5 sm:col-span-1">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Link2 className="size-4" /> Link xem live cho máy khác
          </p>
          <LinkField url={lanUrl} label="Sao chép link xem live" />
        </div>
        <div className="min-w-0 space-y-0.5 text-xs text-muted-foreground">
          <p>Mở link → nhập tên thiết bị → bấm XEM LIVE. TV, laptop, điện thoại đều được, không cần cài gì.</p>
          {fallback && (
            <div className="flex flex-wrap items-center gap-x-1.5">
              <span>Dự phòng (khi link trên bị lỗi):</span>
              <span className="flex min-w-0 items-center">
                <code className="break-all select-all">{fallback}</code>
                <CopyButton text={fallback} iconLabel="Sao chép link dự phòng" />
              </span>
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
