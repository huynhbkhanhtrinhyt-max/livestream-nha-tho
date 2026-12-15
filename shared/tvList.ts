// Danh sách vị trí đặt TV. Dùng chung cho trang chọn tầng (web) và sắp xếp thiết bị (server).
export const TV_LIST = [
  { id: 'tang-1', name: 'Tầng 1' },
  { id: 'tang-2', name: 'Tầng 2' },
  { id: 'tang-3', name: 'Tầng 3' },
  { id: 'tang-4', name: 'Tầng 4' },
  { id: 'ngoai-troi', name: 'Ngoài trời' },
] as const

export type TvListItem = (typeof TV_LIST)[number]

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
