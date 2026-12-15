import { useState } from 'react'
import { EyeOff, Megaphone } from 'lucide-react'
import type { Ticker } from '@shared/protocol'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useRunAction } from '@/hooks/useRunAction'
import { TICKER_PRESETS } from '@/mocks/tickerPresets'
import { controlService } from '@/services/serviceFactory'

const MAX_LENGTH = 200

/** Chữ chạy thông báo trên TV nội bộ (không lên Facebook/YouTube). */
export function TickerCard({ ticker }: { ticker: Ticker | null }) {
  const { busy, run } = useRunAction()
  const [text, setText] = useState('')
  const [repeat, setRepeat] = useState('2')
  const trimmed = text.trim()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Chữ chạy trên TV</CardTitle>
        <CardDescription>Chỉ hiện trên TV trong nhà thờ, không lên Facebook/YouTube</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>Câu có sẵn</Label>
          <Select value="" onValueChange={setText}>
            <SelectTrigger className="h-10 w-full">
              <SelectValue placeholder="Chọn một câu…" />
            </SelectTrigger>
            <SelectContent>
              {TICKER_PRESETS.map((preset) => (
                <SelectItem key={preset} value={preset} className="whitespace-normal">
                  {preset}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="ticker-text">Nội dung</Label>
          <Textarea
            id="ticker-text"
            rows={3}
            maxLength={MAX_LENGTH}
            placeholder="Ví dụ: Mời các em thiếu nhi về tầng 3 lúc 19h"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <p className="text-right text-xs text-muted-foreground">
            {text.length}/{MAX_LENGTH}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-2">
            <Label>Chạy</Label>
            <Select value={repeat} onValueChange={setRepeat}>
              <SelectTrigger className="h-10 w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4, 5].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n} lần
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex min-w-48 flex-1 gap-2">
            <Button
              className="h-10 flex-1"
              disabled={!trimmed || busy !== null}
              onClick={() => void run('show', () => controlService.showTicker(trimmed, Number(repeat)), 'Đã hiện chữ chạy')}
            >
              <Megaphone /> HIỆN CHỮ
            </Button>
            <Button
              variant="outline"
              className="h-10"
              disabled={!ticker || busy !== null}
              onClick={() => void run('hide', () => controlService.hideTicker(), 'Đã ẩn chữ chạy')}
            >
              <EyeOff /> Ẩn
            </Button>
          </div>
        </div>

        {ticker && (
          <div className="flex items-start gap-2 rounded-md bg-muted p-3 text-sm">
            <Badge className="shrink-0 bg-red-600 text-white">Đang hiện</Badge>
            <span className="line-clamp-2">“{ticker.text}”</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
