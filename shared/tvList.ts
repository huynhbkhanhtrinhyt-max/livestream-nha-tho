// Tên thiết bị xem live (người dùng tự gõ trên màn hình vào xem) → id dạng slug.

/** Đổi tên tự gõ (vd "Phòng thiếu nhi") thành id dạng slug (vd "phong-thieu-nhi"). */
export function toTvId(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
  return slug || 'khac'
}
