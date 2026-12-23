import { useEffect } from 'react'
import { controlService } from '@/services/serviceFactory'

/**
 * Máy chính: báo server khi cửa sổ phần mềm đang đóng (Daniel chốt 24/12: đang phát mà bấm X = dừng phát và tắt hệ thống).
 * Chỉ cửa sổ riêng mở bằng biểu tượng (`display-mode: standalone`), không tính tab trình duyệt thường: ở đó gõ địa chỉ khác
 * hay bấm Back cũng là "đóng trang". F5 cũng báo, nhưng trang nối lại ngay nên server không tắt gì (`services/windowClose.ts`).
 */
export function useWindowClosing(isMainPc: boolean): void {
  useEffect(() => {
    if (!isMainPc || !window.matchMedia('(display-mode: standalone)').matches) return
    const onHide = () => controlService.windowClosing()
    window.addEventListener('pagehide', onHide)
    return () => window.removeEventListener('pagehide', onHide)
  }, [isMainPc])
}
