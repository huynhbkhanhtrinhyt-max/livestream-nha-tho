import { Church, Star } from 'lucide-react'
import { currentSeason } from '@/lib/season'
import { cn } from '@/lib/utils'

/** Biểu tượng của hệ thống: ngôi sao trong mùa Giáng sinh, hình nhà thờ vào các ngày khác. */
export function BrandIcon({ className }: { className?: string }) {
  return currentSeason() === 'christmas' ? (
    <Star aria-hidden className={cn('fill-amber-400 text-amber-400', className)} />
  ) : (
    <Church aria-hidden className={cn('text-amber-400', className)} />
  )
}
