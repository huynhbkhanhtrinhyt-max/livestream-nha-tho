import { Laptop, Monitor, Smartphone, Tv } from 'lucide-react'
import type { DeviceKind } from '@shared/protocol'

/** Biểu tượng theo loại thiết bị: TV, điện thoại, máy tính. */
export function DeviceIcon({ kind, className }: { kind: DeviceKind; className?: string }) {
  if (kind === 'mobile') return <Smartphone className={className} />
  if (kind === 'desktop') return <Laptop className={className} />
  if (kind === 'smart-tv' || kind === 'samsung-tizen' || kind === 'lg-webos' || kind === 'android-tv' || kind === 'fire-tv') {
    return <Tv className={className} />
  }
  return <Monitor className={className} />
}
