import { useState } from 'react'
import { Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { StandbyImagePicker } from './standby/StandbyImagePicker'
import { StandbyPreview } from './standby/StandbyPreview'

const MAX_LENGTH = 200

interface Props {
  standbyText: string
  /** Ảnh nền đang dùng (null = nền mặc định theo mùa). */
  standbyImage: string | null
}

/**
 * Màn chờ trên TV (khi chưa phát). Đưa ra trang chính cho dễ thấy (Daniel yêu cầu 20/12). 22/12: thêm khung xem thử
 * (y như TV) và đổi ảnh nền.
 */
export function StandbyCard({ standbyText, standbyImage }: Props) {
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
        <CardDescription>TV hiện màn này khi chưa phát sóng: dòng chữ dưới lời chào và ảnh nền</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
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
        {!trimmed && <p className="text-xs text-red-600">Chữ trên màn chờ không được để trống</p>}
        {changed && trimmed && <p className="text-xs text-amber-600">Chữ mới chưa lưu: bấm LƯU thì TV mới thấy</p>}
        <StandbyPreview text={trimmed || standbyText} image={standbyImage} />
        <StandbyImagePicker hasImage={standbyImage !== null} />
      </CardContent>
    </Card>
  )
}
