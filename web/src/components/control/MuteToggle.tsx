import { Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Nút Bật tiếng / Tắt tiếng cho khung Xem live (mặc định tắt tiếng để tránh vọng). */
export function MuteToggle({ muted, onToggle }: { muted: boolean; onToggle: () => void }) {
  return (
    <Button variant="outline" size="sm" className="h-9" onClick={onToggle}>
      {muted ? <VolumeX /> : <Volume2 />}
      {muted ? 'Bật tiếng' : 'Tắt tiếng'}
    </Button>
  )
}

export function EchoWarning() {
  return <p className="text-xs text-amber-600 dark:text-amber-400">Đeo tai nghe để tránh tiếng vọng trong phòng</p>
}
