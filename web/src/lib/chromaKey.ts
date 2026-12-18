// Xoá nền xanh lá (Daniel chọn 18/12): người làm slide dùng nền xanh lá, lớp trình chiếu xoá màu đó để chữ / hình
// trang trí của slide đè thẳng lên camera (như Chroma Key của OBS).

export interface ChromaOptions {
  /** Điểm "xanh hơn" đỏ và lam quá chừng này (0–255) mới bắt đầu trong suốt. */
  threshold?: number
  /** Khoảng chuyển từ đục sang trong suốt hẳn (viền mềm, không răng cưa). */
  softness?: number
}

/**
 * Xoá nền xanh lá khỏi ảnh RGBA (dữ liệu của ImageData), sửa tại chỗ. Điểm càng xanh càng trong suốt; viền còn
 * ám xanh thì bớt xanh đi (khử ám màu). Chữ trắng, vàng, đỏ… giữ nguyên.
 */
export function keyGreen(data: Uint8ClampedArray, { threshold = 40, softness = 60 }: ChromaOptions = {}): void {
  for (let i = 0; i < data.length; i += 4) {
    const red = data[i]
    const green = data[i + 1]
    const blue = data[i + 2]
    const other = Math.max(red, blue)
    const spill = green - other
    if (spill <= threshold) continue
    const keep = 1 - Math.min(1, (spill - threshold) / softness)
    data[i + 3] = Math.round(data[i + 3] * keep)
    data[i + 1] = other
  }
}
