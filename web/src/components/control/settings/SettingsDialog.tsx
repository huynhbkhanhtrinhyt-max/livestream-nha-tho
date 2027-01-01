import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import type { ObsPasswordSource, SettingsPatch, SettingsView } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { AutoOpenObsField } from './AutoOpenObsField'
import { LightVideosField } from './LightVideosField'
import { buildPatch, draftFrom, isUnsaved, type SettingsDraft } from './settingsDraft'
import { SlideStyleField } from './SlideStyleField'
import { StreamKeyField } from './StreamKeyField'
import { TransitionField } from './TransitionField'
import { UpdateSection } from './UpdateSection'

const OBS_SOURCE: Record<ObsPasswordSource, string> = {
  obs: 'Đang tự lấy mật khẩu từ OBS trên máy chính (nên để vậy).',
  web: 'Đang dùng mật khẩu đã nhập ở đây.',
  env: 'Đang dùng mật khẩu trong file .env.',
  none: 'OBS không đặt mật khẩu.',
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  isMainPc: boolean
  streaming: boolean
  /** Đã bấm Cập nhật: trang chuyển sang màn "Đang cập nhật…". */
  onUpdateStarted: (oldVersion: string) => void
}

/**
 * ⚙ Cài đặt: kiểu chuyển hình, tự mở OBS (29/12), tự giảm video nặng (31/12), kiểu chiếu PowerPoint (1/1/2027), stream key Facebook/YouTube, mật khẩu OBS (chữ màn chờ nằm ở thẻ "Màn chờ trên TV" trên trang) (máy nào đang điều khiển cũng sửa được)
 * và Cập nhật phần mềm (chỉ máy chính bấm được). Công tắc và ô chọn lưu ngay khi gạt; LƯU chỉ dành cho ô phải gõ. Trước 1/1/2027 gạt xong phải kéo xuống bấm LƯU, đóng hộp là
 * mất mà không báo gì (Daniel gặp với "Tự mở OBS").
 */
export function SettingsDialog({ open, onOpenChange, isMainPc, streaming, onUpdateStarted }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Cài đặt</DialogTitle>
          <DialogDescription>Công tắc gạt là lưu ngay. Khoá và mật khẩu thì bấm LƯU.</DialogDescription>
        </DialogHeader>
        {/* Nội dung chỉ có khi hộp đang mở: mỗi lần mở là tải lại cài đặt mới nhất. */}
        <SettingsBody onClose={() => onOpenChange(false)}>
          <UpdateSection
            isMainPc={isMainPc}
            streaming={streaming}
            onStarted={(oldVersion) => {
              onOpenChange(false)
              onUpdateStarted(oldVersion)
            }}
          />
        </SettingsBody>
      </DialogContent>
    </Dialog>
  )
}

/** `children`: mục Cập nhật phần mềm, nằm trên nút Huỷ / LƯU. */
function SettingsBody({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const [view, setView] = useState<SettingsView | null>(null)
  const [draft, setDraft] = useState<SettingsDraft | null>(null)
  const [saving, setSaving] = useState(false)
  const { busy, run } = useRunAction()
  const closeRef = useRef(onClose)
  useLayoutEffect(() => {
    closeRef.current = onClose
  })

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const loaded = await controlService.getSettings()
        if (cancelled) return
        setView(loaded)
        setDraft(draftFrom(loaded))
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Không mở được cài đặt')
        closeRef.current()
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  /** Công tắc, ô chọn: hiện ngay rồi lưu; máy chính không nhận thì về như cũ. */
  const apply = (patch: Pick<SettingsPatch, 'transition' | 'autoOpenObs' | 'lightVideos' | 'slideStyle'>) => {
    if (!view) return
    setView({ ...view, ...patch })
    void run(
      'apply',
      async () => {
        try {
          await controlService.saveSettings(patch)
        } catch (error) {
          setView(view)
          throw error
        }
      },
      'Đã lưu',
    )
  }
  const unsaved = view !== null && draft !== null && isUnsaved(view, draft)

  const save = async () => {
    if (!view || !draft) return
    const result = buildPatch(view, draft)
    if ('error' in result) {
      toast.error(result.error)
      return
    }
    setSaving(true)
    try {
      await controlService.saveSettings(result.patch)
      toast.success('Đã lưu cài đặt')
      onClose()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không lưu được, thử lại')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {!view || !draft ? (
        <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" /> Đang tải…
        </div>
      ) : (
        <form
          id="settings-form"
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <fieldset className="space-y-4" disabled={busy !== null}>
            <TransitionField value={view.transition} onChange={(transition) => apply({ transition })} />
            <AutoOpenObsField value={view.autoOpenObs} onChange={(autoOpenObs) => apply({ autoOpenObs })} />
            <LightVideosField value={view.lightVideos} machine={view.machine} onChange={(lightVideos) => apply({ lightVideos })} />
            <SlideStyleField value={view.slideStyle} machine={view.machine} onChange={(slideStyle) => apply({ slideStyle })} />
          </fieldset>
          <StreamKeyField
            target="youtube"
            current={view.youtube}
            draft={draft.youtube}
            onChange={(youtube) => setDraft({ ...draft, youtube })}
          />
          <StreamKeyField
            target="facebook"
            current={view.facebook}
            draft={draft.facebook}
            onChange={(facebook) => setDraft({ ...draft, facebook })}
          />

          <section className="space-y-2 rounded-lg border p-3">
            <Label htmlFor="obs-password" className="text-base font-semibold">
              Mật khẩu OBS
            </Label>
            <div className="flex gap-2">
              <Input
                id="obs-password"
                type="password"
                autoComplete="new-password"
                className="h-10"
                placeholder="Để trống = giữ như cũ"
                value={draft.obsPassword}
                onChange={(e) => setDraft({ ...draft, obsPassword: e.target.value, obsPasswordClear: false })}
              />
              {view.obsPassword === 'web' && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-10"
                  onClick={() => setDraft({ ...draft, obsPassword: '', obsPasswordClear: true })}
                >
                  Tự lấy từ OBS
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {draft.obsPasswordClear ? 'Sẽ tự lấy mật khẩu từ OBS khi bấm Lưu.' : OBS_SOURCE[view.obsPassword]} Chỉ nhập khi
              màn hình báo "Sai mật khẩu kết nối OBS".
            </p>
          </section>
        </form>
      )}
      {children}
      {/* Luôn nằm ở đáy hộp: gõ khoá xong là thấy nút LƯU, khỏi kéo xuống. */}
      <DialogFooter className="sticky -bottom-6 -mx-6 -mb-6 items-center border-t bg-background px-6 py-3">
        {unsaved && <p className="text-sm font-medium text-amber-700 sm:mr-auto dark:text-amber-400">Chưa lưu. Bấm LƯU để giữ lại.</p>}
        <Button variant="outline" className="h-10" onClick={onClose}>
          {unsaved ? 'Huỷ' : 'Đóng'}
        </Button>
        <Button type="submit" form="settings-form" className="h-10" disabled={!unsaved || saving}>
          {saving ? <Loader2 className="animate-spin" /> : <Save />} LƯU
        </Button>
      </DialogFooter>
    </>
  )
}
