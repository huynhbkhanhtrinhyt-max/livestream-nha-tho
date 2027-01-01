import { useState } from 'react'
import { EyeOff, Megaphone, Plus } from 'lucide-react'
import { MAX_TICKER_PRESETS, type Ticker, type TickerPreset } from '@shared/protocol'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { TickerPresets } from './TickerPresets'

const MAX_LENGTH = 200

/** Chữ chạy thông báo trên TV nội bộ (không lên Facebook/YouTube). */
export function TickerCard({ ticker, presets }: { ticker: Ticker | null; presets: TickerPreset[] }) {
  const { busy, run } = useRunAction()
  const [text, setText] = useState('')
  const [repeat, setRepeat] = useState('2')
  const trimmed = text.trim()
  const alreadySaved = presets.some((p) => p.text === trimmed)
  const full = presets.length >= MAX_TICKER_PRESETS

  return (
    <Card data-guide="ticker">
      <CardHeader>
        <CardTitle>Chữ chạy trên TV</CardTitle>
        <CardDescription>Chỉ hiện trên TV trong nhà thờ, không lên Facebook/YouTube</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <TickerPresets presets={presets} onPick={setText} />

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
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-9"
              disabled={!trimmed || alreadySaved || full || busy !== null}
              onClick={() => void run('save', async () => void (await controlService.addTickerPreset(trimmed)), 'Đã lưu thành câu có sẵn')}
            >
              <Plus /> Lưu thành câu có sẵn
            </Button>
            <span className="text-xs text-muted-foreground">
              {alreadySaved ? 'Câu này đã có sẵn' : full ? `Đã đủ ${MAX_TICKER_PRESETS} câu, xoá bớt để thêm` : ''}
            </span>
            <span className="ml-auto text-xs text-muted-foreground">
              {text.length}/{MAX_LENGTH}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-2">
            <Label>Chạy</Label>
            <Select value={repeat} onValueChange={setRepeat}>
              <SelectTrigger className="h-10 desk:h-8 w-28">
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
              className="h-10 desk:h-8 flex-1"
              disabled={!trimmed || busy !== null}
              onClick={() => void run('show', () => controlService.showTicker(trimmed, Number(repeat)), 'Đã hiện chữ chạy')}
            >
              <Megaphone /> HIỆN CHỮ
            </Button>
            <Button
              variant="outline"
              className="h-10 desk:h-8"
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
