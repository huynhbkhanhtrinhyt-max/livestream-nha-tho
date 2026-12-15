import { Link2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { fallbackPlayerUrl } from '@/config'
import { CopyButton } from './CopyButton'

/** Dải link xem live (luôn thấy) để gửi cho máy khác qua Zalo/tin nhắn. */
export function ShareLinkCard({ lanUrl }: { lanUrl: string }) {
  const fallback = fallbackPlayerUrl(lanUrl)
  return (
    <Card className="py-4">
      <CardContent className="space-y-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <Link2 className="size-4" /> Link xem live cho máy khác:
          </span>
          <code className="text-lg font-semibold break-all select-all">{lanUrl}</code>
          <CopyButton text={lanUrl} className="sm:ml-auto" />
        </div>
        {fallback && (
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span>Link dự phòng (khi trang chính bị lỗi):</span>
            <code className="select-all">{fallback}</code>
            <CopyButton text={fallback} small />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
