import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { useQrCode } from '@/hooks/useQrCode'

/** Mã QR nhỏ của link xem live (Daniel chốt 19/12); bấm vào thì phóng to giữa màn hình để điện thoại ở xa quét. */
export function LinkQrCode({ link }: { link: string }) {
  const qr = useQrCode(link)
  if (!qr) return null

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex shrink-0 flex-col items-center gap-1 rounded-md p-1 text-[11px] text-muted-foreground hover:bg-muted"
          aria-label="Phóng to mã QR"
        >
          <img src={qr} alt="Mã QR link xem live" className="size-28 rounded bg-white" />
          Bấm để phóng to
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Quét mã để xem live</DialogTitle>
          <DialogDescription>Mở camera điện thoại (cùng wifi nhà thờ), hướng vào mã này rồi bấm vào link hiện ra.</DialogDescription>
        </DialogHeader>
        <img src={qr} alt="Mã QR link xem live" className="mx-auto aspect-square w-full max-w-80 rounded bg-white" />
        <p className="text-center font-mono text-lg font-semibold select-all">{link}</p>
      </DialogContent>
    </Dialog>
  )
}
