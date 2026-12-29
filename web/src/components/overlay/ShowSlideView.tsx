import { useEffect, useLayoutEffect, useRef } from 'react'
import type { ShowItem, ShowSlide } from '@shared/protocol'
import { frameStyle, loadShowFonts, SHOW_TEXT } from '@/lib/showStyle'
import { cn } from '@/lib/utils'
import { Fading } from './Fading'

/** Chữ co giãn cho vừa khung ("auto size" của FreeShow): to nhất là chừng này lần cỡ mặc định. */
const MAX_GROW = 2.5

function fit(box: HTMLElement, text: HTMLElement): void {
  text.style.zoom = '1'
  const wanted = Math.min(MAX_GROW, box.clientHeight / Math.max(1, text.scrollHeight), box.clientWidth / Math.max(1, text.scrollWidth))
  if (wanted < 1) text.style.zoom = String(wanted)
}

/** 1 khung chữ, xếp y như FreeShow: chữ nằm giữa khung, dòng dài tự xuống dòng cho cân. */
function TextBox({ item }: { item: ShowItem }) {
  const box = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (item.auto && box.current && text.current) fit(box.current, text.current)
  }, [item])

  return (
    <div className="absolute" style={{ ...SHOW_TEXT, ...frameStyle(item.style) }}>
      <div ref={box} className="flex size-full" style={{ alignItems: item.align }}>
        <div ref={text} className="flex w-full flex-col">
          {item.lines.map((line, i) => (
            <div key={i} className="w-full wrap-break-word whitespace-pre-wrap" style={{ textAlign: line.align, textWrap: 'balance' }}>
              {line.text.map((part, k) => (
                <span key={k} style={frameStyle(part.style)}>
                  {part.value || '\u200b'}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Background({ background }: { background: NonNullable<ShowSlide['background']> }) {
  const fill = 'absolute inset-0 size-full object-cover'
  if (background.kind === 'image') return <img src={background.url} alt="" className={fill} />
  return <video src={background.url} className={fill} autoPlay muted playsInline loop={background.loop} preload="auto" />
}

/**
 * Slide của bài hát FreeShow do phần mềm tự vẽ (Daniel chốt 29/12): nền (màu, ảnh, video) ở dưới, chữ ở trên. Đổi slide thì chữ mờ dần 0,5 giây như FreeShow,
 * nền giống nhau thì chạy tiếp. Khung chứa phải có `@container`: mọi số đo tính theo bề ngang khung.
 */
export function ShowSlideView({ slide, id, className }: { slide: ShowSlide; id: string; className?: string }) {
  useEffect(loadShowFonts, [])
  const { background, color, items } = slide

  return (
    <div className={cn('@container relative overflow-hidden bg-black', className)} style={color ? { backgroundColor: color } : undefined}>
      {background && (
        <Fading id={background.url}>
          <Background background={background} />
        </Fading>
      )}
      <Fading id={id}>
        {items.map((item, i) => (
          <TextBox key={i} item={item} />
        ))}
      </Fading>
    </div>
  )
}
