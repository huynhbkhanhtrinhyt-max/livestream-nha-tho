import { useState } from 'react'
import { Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'

const MAX_LENGTH = 200

/** Dòng chữ trên màn chờ của TV (khi chưa phát). Đưa ra trang chính cho dễ thấy (Daniel yêu cầu 20/12). */
export function StandbyCard({ standbyText }: { standbyText: string }) {
  const { busy, run } = useRunAction()
  // null = chưa sửa: ô luôn hiện chữ đang dùng (máy khác đổi thì thấy ngay).
  const [draft, setDraft] = useState<string | null>(null)
  const value = draft ?? standbyText
  const trimmed = value.trim()
  const changed = trimmed !== standbyText

  const save = () =>
    void run(
      'standby',
      async () => {
        await controlService.saveSettings({ standbyText: trimmed })
        setDraft(null)
      },
      'Đã lưu, TV đang ở màn chờ thấy ngay',
    )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Màn chờ trên TV</CardTitle>
        <CardDescription>Dòng chữ dưới lời chào khi chưa phát sóng</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault()
            if (trimmed && changed) save()
          }}
        >
          <Input
            aria-label="Chữ trên màn chờ"
            className="h-10 flex-1"
            maxLength={MAX_LENGTH}
            placeholder="Ví dụ: Chương trình sẽ bắt đầu lúc 19:00"
            value={value}
            onChange={(e) => setDraft(e.target.value)}
          />
          <Button type="submit" className="h-10" disabled={!trimmed || !changed || busy !== null}>
            <Save /> LƯU
          </Button>
        </form>
        {!trimmed && <p className="mt-2 text-xs text-red-600">Chữ trên màn chờ không được để trống</p>}
      </CardContent>
    </Card>
  )
}
