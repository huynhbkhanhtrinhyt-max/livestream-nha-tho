// Phím tắt của trình duyệt cần chặn ở cửa sổ điều khiển cho giống phần mềm (Daniel chốt 24/12): công cụ lập trình (F12), ô tìm
// kiếm (Ctrl+F), in, lưu, đóng cửa sổ (Ctrl+W: đang phát mà lỡ bấm là 10 giây sau dừng phát)… Vẫn dùng được: F5 và Ctrl+R (câu
// báo lỗi hướng dẫn bấm F5), F11, Ctrl+C/V/X/A/Z, Ctrl+0 (đưa cỡ chữ về bình thường).
export interface KeyPress {
  /** Phím vật lý (`KeyF`), không đổi theo bộ gõ tiếng Việt. */
  code: string
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}

const ALONE = new Set(['F3', 'F7', 'F12'])
const WITH_CTRL = new Set([
  'KeyF', 'KeyG', 'KeyP', 'KeyS', 'KeyU', 'KeyO', 'KeyW', 'KeyN', 'KeyT', 'KeyH', 'KeyJ', 'KeyD', 'KeyE', 'KeyK', 'KeyL', 'F4',
  'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract',
])
const WITH_CTRL_SHIFT = new Set(['KeyI', 'KeyC', 'KeyB', 'KeyM', 'Delete'])
const WITH_ALT = new Set(['ArrowLeft', 'ArrowRight', 'Home'])
const DEV_TOOLS = new Set(['F12', 'KeyI', 'KeyJ', 'KeyC'])

/** `keepDevTools`: đang chạy `npm run dev:web` thì vẫn mở được công cụ lập trình. */
export function isBrowserShortcut({ code, ctrlKey, shiftKey, altKey }: KeyPress, keepDevTools = false): boolean {
  if (keepDevTools && (code === 'F12' || (ctrlKey && shiftKey && DEV_TOOLS.has(code)))) return false
  // AltGr trên một số bàn phím = Ctrl + Alt: đang gõ ký tự, không phải phím tắt.
  if (ctrlKey && altKey) return false
  if (altKey) return WITH_ALT.has(code)
  if (ctrlKey) return WITH_CTRL.has(code) || ALONE.has(code) || (shiftKey && WITH_CTRL_SHIFT.has(code))
  return ALONE.has(code)
}
