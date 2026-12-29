// Đổi kiểu chữ trong file bài hát FreeShow (số đo theo khung 1920 × 1080) sang đơn vị theo bề ngang khung chứa, để cùng 1 slide vẽ đúng ở máy chiếu, ở lớp trong
// OBS và ở khung Xem live nhỏ.
import type { CSSProperties } from 'react'

const FRAME_WIDTH = 1_920

/** "font-size 96px" → "5cqw". Số không có đơn vị (line-height 1.1) giữ nguyên. */
export const toFrame = (value: string): string => value.replace(/(-?\d*\.?\d+)px/g, (_, size: string) => `${Number(((Number(size) / FRAME_WIDTH) * 100).toFixed(4))}cqw`)

export const frameStyle = (style: Record<string, string>): CSSProperties => Object.fromEntries(Object.entries(style).map(([name, value]) => [name, name === 'fontFamily' ? `${value}, ${FALLBACK_FONT}` : toFrame(value)])) as CSSProperties

const FALLBACK_FONT = "CMGSans, 'Be Vietnam Pro', sans-serif"

/** Kiểu mặc định của FreeShow 1.6.8 cho khung chữ. */
export const SHOW_TEXT: CSSProperties = {
  color: '#fff',
  fontFamily: FALLBACK_FONT,
  fontSize: toFrame('100px'),
  fontWeight: 400,
  lineHeight: 1.1,
  WebkitTextStrokeColor: '#000',
  paintOrder: 'stroke fill',
  textShadow: toFrame('2px 2px 10px #000'),
}

let fonts: Promise<unknown> | null = null
/** Phông mặc định của FreeShow, server lấy từ FreeShow đã cài trên máy chính; không có thì dùng phông của phần mềm. Nạp 1 lần cho cả trang. */
export function loadShowFonts(): void {
  const add = async (name: string, weight: string, style: string) => {
    const face = new FontFace('CMGSans', `url(/api/freeshow-font/${name})`, { weight, style })
    document.fonts.add(await face.load())
  }
  fonts ??= Promise.allSettled([add('Medium', '400', 'normal'), add('Bold', '700', 'normal'), add('MediumItalic', '400', 'italic'), add('BoldItalic', '700', 'italic')])
}
