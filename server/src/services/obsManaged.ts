// Nguồn/cảnh do phần mềm tự tạo trong OBS (người vận hành không bật/tắt bằng tay): lớp "Lời bài hát (tự động)" và
// mọi thứ tên bắt đầu bằng "_" (cảnh phụ của hình HDMI, nền dải lời…; cùng quy ước "_" = cảnh phụ của nút chọn cảnh).
import { LYRICS_INPUT_NAME } from './obsOverlay'

export const isManagedSource = (name: string): boolean => name === LYRICS_INPUT_NAME || name.startsWith('_')

/** Nguồn chỉ có tiếng (mic, tiếng máy tính, tiếng ứng dụng): không có hình nên không nằm trong danh sách chọn hình. */
export const isAudioOnlyKind = (inputKind: string): boolean => /wasapi|coreaudio|pulse|alsa|jack|sndio|audio/.test(inputKind)
