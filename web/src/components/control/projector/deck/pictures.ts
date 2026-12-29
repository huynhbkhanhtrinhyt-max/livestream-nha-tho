import { createSlidePictures } from '@/lib/slidePictures'
import { controlService } from '@/services/serviceFactory'

/** Dùng chung cả trang: chuyển tab trên điện thoại rồi quay lại không phải xin ảnh lần nữa. */
export const slidePictures = createSlidePictures((show, index) => controlService.deckPicture(show, index))
/** Ảnh nhỏ của ảnh / video nền FreeShow (theo mã file). */
export const filePictures = createSlidePictures((id) => controlService.freeshowPicture(id))
