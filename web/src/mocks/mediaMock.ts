// Dữ liệu giả: ảnh / video đã dùng buổi trước (?media=used).
import type { MediaView } from '@shared/protocol'

const MB = 1024 ** 2
const base = { loop: false, play: null, url: null, lightening: null }

export const initialMockMedia = (used: boolean): MediaView[] =>
  used
    ? [
        { ...base, id: 'm90001', name: 'Video mở đầu.mp4', kind: 'video', bytes: 340 * MB, seconds: 12 },
        // Tên file tải từ Facebook: dài, không dấu cách (từng tràn đè lên nút zoom, 26/12).
        { ...base, id: 'm90005', name: '1798001645017_72021322167049895_g6489136571703194966_450.jpg', kind: 'image', bytes: 0.2 * MB, seconds: null },
        { ...base, id: 'm90002', name: 'Thông báo tuần này.jpg', kind: 'image', bytes: 0.4 * MB, seconds: null },
        { ...base, id: 'm90003', name: 'Nền trước giờ lễ có tên file rất dài để thử xuống dòng.mov', kind: 'video', bytes: 1.4 * 1024 * MB, seconds: 3725, loop: true },
        { ...base, id: 'm90004', name: 'Lịch sinh hoạt tháng 1.png', kind: 'image', bytes: 2 * MB, seconds: null },
      ]
    : []
