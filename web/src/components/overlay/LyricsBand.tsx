import { useLayoutEffect, useRef, useState } from 'react'
import { LowerBand } from './LowerBand'

/** Cỡ chữ lớn nhất / nhỏ nhất theo bề ngang khung. */
const MAX_FONT_CQW = 4.2
const MIN_FONT_CQW = 2.2
/** Chữ chiếm tối đa chừng này bề ngang, chừa lề 2 bên. */
const MAX_TEXT_WIDTH = 0.92

/** Lời bài hát 2 dòng ở dải đáy (Be Vietnam Pro đậm). Dòng dài thì chữ tự nhỏ lại; nhỏ hết cỡ vẫn dài thì xuống dòng. */
export function LyricsBand({ lines }: { lines: string[] }) {
  const [fontCqw, setFontCqw] = useState(MAX_FONT_CQW)
  const [wrap, setWrap] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  // Đo bề ngang thật của từng dòng rồi giảm cỡ chữ cho vừa (font đã nhúng sẵn).
  useLayoutEffect(() => {
    const box = boxRef.current
    const frame = box?.parentElement
    if (!box || !frame) return
    const maxWidth = frame.clientWidth * MAX_TEXT_WIDTH
    let size = MAX_FONT_CQW
    box.style.whiteSpace = 'nowrap'
    box.style.fontSize = `${size}cqw`
    const widest = () => Math.max(...Array.from(box.children, (child) => (child as HTMLElement).scrollWidth))
    while (widest() > maxWidth && size > MIN_FONT_CQW) {
      size = Math.max(MIN_FONT_CQW, size * 0.94)
      box.style.fontSize = `${size}cqw`
    }
    setWrap(widest() > maxWidth)
    setFontCqw(size)
  }, [lines])

  return (
    <LowerBand>
      <div
        key={lines.join('\n')}
        ref={boxRef}
        className="animate-in fade-in flex max-w-full flex-col items-center text-center leading-tight font-bold text-white duration-200"
        style={{ fontSize: `${fontCqw}cqw`, whiteSpace: wrap ? 'normal' : 'nowrap', textShadow: '0 2px 8px rgba(0,0,0,.85)' }}
      >
        {lines.map((line, i) => (
          <span key={i} className="text-balance">
            {line}
          </span>
        ))}
      </div>
    </LowerBand>
  )
}
