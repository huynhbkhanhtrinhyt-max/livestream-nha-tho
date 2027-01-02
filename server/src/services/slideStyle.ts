// Chiếu PowerPoint kiểu nào (mặc định Nhẹ máy cho mọi máy, Daniel chốt 2/1/2027). Tự động = máy mạnh thì PowerPoint thật đủ hiệu ứng, máy yếu thì chiếu bằng ảnh (lightDeck.ts). Người dùng chọn hẳn 1 kiểu
// trong Cài đặt được; máy mạnh đang quá tải thì bấm [Chiếu nhẹ cho buổi này], tắt hệ thống là hết.
import type { SlideStyle, SlideStyleState } from '../../../shared/protocol'

export interface SlideStyleDeps {
  /** settingsService.slideStyle */
  choice: () => SlideStyle
  /** machinePower.isStrongMachine */
  strong: boolean
  onChange: () => void
}

export function createSlideStyle({ choice, strong, onChange }: SlideStyleDeps) {
  let today = false
  const light = (): boolean => today || choice() === 'light' || (choice() === 'auto' && !strong)
  return {
    light,
    getState: (): SlideStyleState => ({ choice: choice(), now: light() ? 'light' : 'full', today }),
    /** PUT /api/lyrics/deck/light-today */
    setToday(on: boolean): void {
      today = on
      onChange()
    },
  }
}

export type SlideStyleService = ReturnType<typeof createSlideStyle>
