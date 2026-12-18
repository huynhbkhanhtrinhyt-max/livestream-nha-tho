import '@fontsource/playfair-display/700.css'
import { Music2 } from 'lucide-react'
import { LowerBand } from './LowerBand'

/**
 * Tựa đề bài hát ở dải đáy (Daniel chốt 18/12): tên bài font có chân (Playfair Display, đóng gói sẵn, có dấu tiếng
 * Việt) in hoa, dòng phụ "Trình bày: …" nhỏ bên dưới (Be Vietnam Pro).
 */
export function TitleBand({ title, subtitle }: { title: string; subtitle: string | null }) {
  return (
    <LowerBand>
      <div
        key={`${title}|${subtitle}`}
        className="animate-in fade-in flex max-w-full flex-col items-center text-center text-white duration-300"
        style={{ textShadow: '0 2px 8px rgba(0,0,0,.85)' }}
      >
        <p
          className="flex items-center gap-[1cqw] leading-tight font-bold tracking-[0.04em] text-balance uppercase"
          style={{ fontFamily: "'Playfair Display', serif", fontSize: title.length > 28 ? '3.4cqw' : '4.4cqw' }}
        >
          <Music2 className="size-[0.8em] shrink-0 text-amber-300" aria-hidden />
          {title}
        </p>
        {subtitle && <p className="mt-[0.5cqw] text-[1.9cqw] font-medium tracking-wide text-white/85">{subtitle}</p>}
      </div>
    </LowerBand>
  )
}
