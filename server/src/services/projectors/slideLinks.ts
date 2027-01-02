// Link hình của kiểu "Máy này" (29/12): ảnh slide PowerPoint, ảnh / video nền trong bài FreeShow. Thẻ <img> / <video> không gửi được token nên kiểm bằng mã bí
// mật trong link, đổi mỗi lần bật server; chỉ có đường cho file mà server vừa tự đưa ra. Trong link chỉ có mã ngắn, không có đường dẫn trên máy chính.
import { randomBytes } from 'node:crypto'
import type { ShowSlide } from '../../../../shared/protocol'
import { shortHash } from '../../lib/folderFiles'
import type { OwnSlide } from '../freeshow/showFiles'

export function createSlideLinks(key = randomBytes(16).toString('hex')) {
  const files = new Map<string, string>()

  function link(kind: 'slide-file' | 'slide-photo', file: string, rest = ''): string {
    const id = shortHash(file.toLowerCase())
    files.set(id, file)
    return `/api/${kind}/${id}${rest}?key=${key}`
  }

  return {
    /** Ảnh slide `index` của file PowerPoint. `stamp`: file vừa sửa thì link đổi, trình duyệt lấy ảnh mới. */
    photo: (file: string, index: number, stamp: string): string => `${link('slide-photo', file, `/${index}`)}&v=${shortHash(stamp)}`,
    /** Slide FreeShow để trang vẽ. */
    show: ({ items, color, background, vote }: OwnSlide): ShowSlide => ({
      ...(vote && { vote }),
      items,
      color,
      background: background && { url: link('slide-file', background.path), kind: background.kind, loop: background.loop, ...(background.fit && { fit: background.fit }) },
    }),
    /** Đường dẫn thật; mã sai hoặc file chưa từng đưa ra thì null. */
    resolve: (id: string, given: string): string | null => (given === key ? (files.get(id) ?? null) : null),
  }
}

export type SlideLinks = ReturnType<typeof createSlideLinks>
