// Kiểu chữ ghi trong file .show của FreeShow ("font-size: 100px;font-family:'SVN-Anastasia';") → kiểu cho React. Chỉ nhận các thuộc tính chữ và khung đã biết,
// bỏ mọi giá trị có đường dẫn: file bài hát có thể do người khác gửi tới.
const TEXT = ['font-family', 'font-size', 'font-weight', 'font-style', 'color', 'text-shadow', 'line-height', 'letter-spacing', 'word-spacing', 'text-transform', 'text-decoration', '-webkit-text-stroke-width', '-webkit-text-stroke-color']
const BOX = ['top', 'left', 'width', 'height', 'transform', 'opacity', 'padding', 'background-color', 'border-radius', 'border-width', 'border-color', 'border-style', ...TEXT]
const SAFE_VALUE = /^[\p{L}\p{N}\s#%.,()'"+-]{1,200}$/u

const isSafe = (value: string) => SAFE_VALUE.test(value) && !/url|expression/i.test(value)

const camel = (name: string) => (name.startsWith('-webkit-') ? `Webkit${name.slice(7)}` : name).replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())

/** "a: 1; b: 2" → từng cặp; phần không có giá trị (";;;;") thì bỏ. */
function pairs(css: string): Array<[string, string]> {
  return css.split(';').flatMap((part) => {
    const at = part.indexOf(':')
    const value = part.slice(at + 1).replace(/!important/i, '').trim()
    return at > 0 && value ? [[part.slice(0, at).trim().toLowerCase(), value] as [string, string]] : []
  })
}

function pick(css: string, allowed: string[]): Record<string, string> {
  return Object.fromEntries(pairs(css).filter(([name, value]) => allowed.includes(name) && isSafe(value)).map(([name, value]) => [camel(name), value]))
}

export const textStyle = (css = ''): Record<string, string> => pick(css, TEXT)
export const boxStyle = (css = ''): Record<string, string> => pick(css, BOX)

/** `align` của khung: chữ nằm trên / giữa / dưới. */
export function boxAlign(css = ''): 'flex-start' | 'center' | 'flex-end' {
  const value = new Map(pairs(css)).get('align-items') ?? ''
  return /start|top/.test(value) ? 'flex-start' : /end|bottom/.test(value) ? 'flex-end' : 'center'
}
/** `align` của dòng. */
export function lineAlign(css = ''): 'left' | 'center' | 'right' | 'justify' {
  const value = new Map(pairs(css)).get('text-align') ?? ''
  return value === 'left' || value === 'right' || value === 'justify' ? value : 'center'
}
/** Màu nền của slide. */
export const safeColor = (value: unknown): string | null => (typeof value === 'string' && isSafe(value) ? value : null)
