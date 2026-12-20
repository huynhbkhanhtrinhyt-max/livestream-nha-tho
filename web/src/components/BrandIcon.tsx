import { BRAND_LOGO } from '@/config'
import { cn } from '@/lib/utils'

/** Logo nhà thờ (quanh năm, Daniel chốt 20/12). Logo cao hơn rộng: `className` đặt chiều cao (vd `size-10`), ảnh tự co. */
export function BrandIcon({ className }: { className?: string }) {
  return <img src={BRAND_LOGO} alt="" aria-hidden draggable={false} className={cn('object-contain', className)} />
}
