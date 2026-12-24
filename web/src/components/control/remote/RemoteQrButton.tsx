import { QrCode } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { useQrCode } from '@/hooks/useQrCode'

export function RemoteQrButton({ link }: { link: string }) {
  const qr = useQrCode(link)
  if (!qr) return null
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-10">
          <QrCode /> Mã QR
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Quét mã để xem từ xa</DialogTitle>
          <DialogDescription>Mở camera điện thoại, hướng vào mã này rồi bấm vào link hiện ra. Không cần wifi nhà thờ.</DialogDescription>
        </DialogHeader>
        <img src={qr} alt="Mã QR link xem từ xa" className="mx-auto aspect-square w-full max-w-80 rounded bg-white" />
      </DialogContent>
    </Dialog>
  )
}
