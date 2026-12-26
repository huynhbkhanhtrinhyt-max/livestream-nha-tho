// Thu nhỏ ảnh nền màn chờ trước khi gửi lên máy chính (Daniel yêu cầu 22/12): ảnh chụp điện thoại 4000×3000 (~5 MB)
// còn khoảng 1920×1440 JPEG ~300–500 KB, TV cũ tải và giải mã nhẹ nhàng. Chạy trên trang điều khiển (trình duyệt mới).

/** Nền phủ kín TV 1080p: cạnh nào cũng không nhỏ hơn khung, không phóng to ảnh nhỏ. */
export const STANDBY_TARGET = { width: 1920, height: 1080 } as const
const JPEG_QUALITY = 0.85

/** Cỡ ảnh sau khi thu nhỏ để vẫn phủ kín khung `max` (kiểu `background-size: cover`). */
export function coverSize(width: number, height: number, max: { width: number; height: number } = STANDBY_TARGET) {
  const scale = Math.min(1, Math.max(max.width / width, max.height / height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** Logo: vừa trong khung 1200×600, không phóng to. */
const LOGO_BOX = { width: 1200, height: 600 } as const
export function containSize(width: number, height: number, max: { width: number; height: number } = LOGO_BOX) {
  const scale = Math.min(1, max.width / width, max.height / height)
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

type Size = { width: number; height: number }

/** Ảnh nền: JPEG cho nhẹ. */
export const resizeForStandby = (file: Blob) => resize(file, coverSize, 'image/jpeg')
/** Logo: PNG để giữ nền trong suốt. */
export const resizeLogo = (file: Blob) => resize(file, containSize, 'image/png')

/** Ảnh chiếu lên live (26/12): vừa khung 1080p; ảnh PNG giữ nền trong suốt. Vẽ lại nên ảnh điện thoại luôn đứng thẳng. */
export const resizeForShow = (file: Blob) => resize(file, (width, height) => containSize(width, height, STANDBY_TARGET), file.type === 'image/png' ? 'image/png' : 'image/jpeg')

/** Đọc ảnh người dùng chọn → ảnh đã thu nhỏ. Ảnh không đọc được (vd HEIC của iPhone) thì báo câu dễ hiểu. */
async function resize(file: Blob, sizeOf: (width: number, height: number) => Size, type: 'image/jpeg' | 'image/png'): Promise<Blob> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('Ảnh này không đọc được. Chọn ảnh JPG hoặc PNG (ảnh iPhone: chụp màn hình rồi chọn ảnh đó).')
  }
  const size = sizeOf(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Trình duyệt này không xử lý được ảnh. Thử trên máy chính.')
  context.drawImage(bitmap, 0, 0, size.width, size.height)
  bitmap.close()
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Chưa thu nhỏ được ảnh. Thử ảnh khác.'))), type, JPEG_QUALITY)
  })
}
