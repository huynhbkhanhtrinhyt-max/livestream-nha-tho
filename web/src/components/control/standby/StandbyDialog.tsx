import { useEffect, useRef, useState } from 'react'
import { Loader2, RotateCcw, Save } from 'lucide-react'
import { toast } from 'sonner'
import type { StandbyLook, StandbyState } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useRunAction } from '@/hooks/useRunAction'
import { resizeForStandby, resizeLogo } from '@/lib/resizeImage'
import { controlService } from '@/services/serviceFactory'
import { BackgroundField } from './BackgroundField'
import { LookFields } from './LookFields'
import { backgroundKind, DEFAULT_DRAFT, draftContent, draftOf, isVideoFile, videoProblem, type FileDraft, type StandbyDraft } from './standbyDraft'
import { StandbyPreview } from './StandbyPreview'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  standby: StandbyState
  streaming: boolean
}

/** Hộp "Sửa màn chờ" (Daniel chốt 22/12): sửa tới đâu khung xem thử đổi tới đó, bấm LƯU thì TV mới đổi. */
export function StandbyDialog({ open, onOpenChange, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[94svh] flex-col sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Sửa màn chờ</DialogTitle>
          <DialogDescription>Sửa và xem thử ở đây. Bấm LƯU thì TV mới đổi.</DialogDescription>
        </DialogHeader>
        {/* Chỉ có khi hộp đang mở: mỗi lần mở bắt đầu từ màn chờ đang dùng. */}
        <StandbyEditor {...rest} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function StandbyEditor({ standby, streaming, onClose }: Omit<Props, 'open' | 'onOpenChange'> & { onClose: () => void }) {
  const [draft, setDraft] = useState<StandbyDraft>(() => draftOf(standby))
  const [previewFailed, setPreviewFailed] = useState(false)
  const { busy, run } = useRunAction()
  const urls = useRef<string[]>([])
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), [])

  const setLook = (patch: Partial<StandbyLook>) => setDraft((d) => ({ ...d, look: { ...d.look, ...patch } }))
  const setBackground = (background: FileDraft) => {
    setPreviewFailed(false)
    setDraft((d) => ({ ...d, background }))
  }
  const fileDraft = (file: File, isVideo: boolean): FileDraft => {
    const url = URL.createObjectURL(file)
    urls.current.push(url)
    return { kind: 'file', file, url, isVideo }
  }
  const pickBackground = (file: File) => {
    const isVideo = isVideoFile(file)
    const problem = isVideo ? videoProblem(file, streaming) : null
    if (problem) toast.error(problem)
    else setBackground(fileDraft(file, isVideo))
  }

  const { background, logo, look } = draft
  const newVideo = background.kind === 'file' && background.isVideo
  const save = () =>
    void run(
      'save',
      async () => {
        const problem = newVideo ? videoProblem(background.file, streaming) : null
        if (problem) throw new Error(problem)
        // Đọc ảnh trước: ảnh hỏng thì báo ngay, chưa đổi gì trên TV.
        const logoImage = logo.kind === 'file' ? await resizeLogo(logo.file) : null
        const image = background.kind === 'file' && !background.isVideo ? await resizeForStandby(background.file) : null
        if (logoImage) await controlService.uploadStandbyLogo(logoImage)
        else if (logo.kind === 'default' && standby.logo) await controlService.removeStandbyLogo()
        if (image) await controlService.uploadStandbyImage(image)
        else if (newVideo) await controlService.uploadStandbyVideo(background.file)
        else if (background.kind === 'default') await controlService.removeStandbyImage()
        await controlService.saveSettings({ standby: look })
        onClose()
      },
      newVideo ? 'Đã lưu. Đang chuyển video, xong thì TV tự đổi' : 'Đã lưu, TV đang ở màn chờ thấy ngay',
    )

  return (
    <>
      <div className="mx-auto w-full max-w-[52svh] shrink-0">
        <StandbyPreview content={draftContent(standby, draft)} onVideoError={() => setPreviewFailed(true)} />
      </div>
      <form
        id="standby-form"
        className="-mx-2 min-h-0 flex-1 space-y-3 overflow-y-auto px-2"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <BackgroundField
          kind={backgroundKind(standby, background)}
          look={look}
          onLook={setLook}
          onPick={pickBackground}
          onDefault={() => setBackground({ kind: 'default' })}
          previewFailed={previewFailed}
        />
        <LookFields
          look={look}
          onLook={setLook}
          hasCustomLogo={logo.kind === 'file' || (logo.kind === 'keep' && standby.logo !== null)}
          onPickLogo={(file) => setDraft((d) => ({ ...d, logo: fileDraft(file, false) }))}
          onDefaultLogo={() => setDraft((d) => ({ ...d, logo: { kind: 'default' } }))}
        />
      </form>
      <DialogFooter className="flex-row flex-wrap justify-end">
        <Button type="button" variant="ghost" className="mr-auto h-10" disabled={busy !== null} onClick={() => setDraft(DEFAULT_DRAFT)}>
          <RotateCcw /> Về mặc định
        </Button>
        <Button type="button" variant="outline" className="h-10" onClick={onClose}>
          Huỷ
        </Button>
        <Button type="submit" form="standby-form" className="h-10" disabled={busy !== null}>
          {busy ? <Loader2 className="animate-spin" /> : <Save />} {busy && newVideo ? 'Đang gửi video…' : 'LƯU'}
        </Button>
      </DialogFooter>
    </>
  )
}
