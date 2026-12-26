// Ảnh / video thêm vào live (26/12): phần của ControlService, tách riêng cho gọn (types.ts đã 200 dòng). Bản giả ở mockMedia.ts.
import { mediaAddedSchema, type MediaAction, type MediaAdded } from '@shared/protocol'
import { uploadFile } from '@/lib/uploadFile'
import { act, fetchAs, token } from './controlApi'
import { ServiceError } from './types'

export interface MediaControls {
  /** Chép 1 ảnh / video vào máy chính + tự thêm nguồn (đang ẩn) vào cảnh đang phát. `onPercent`: đã gửi mấy phần trăm. */
  uploadMedia(file: Blob, name: string, onPercent: (percent: number) => void): Promise<MediaAdded>
  /** Thêm lại file đã dùng buổi trước vào cảnh đang phát. */
  addMedia(id: string): Promise<MediaAdded>
  /** Gỡ khỏi cảnh, file vẫn ở mục Đã dùng. */
  takeOutMedia(id: string): Promise<void>
  /** Xoá hẳn bản đã chép vào máy chính. */
  removeMedia(id: string): Promise<void>
  loopMedia(id: string, loop: boolean): Promise<void>
  /** Video đang chiếu: tạm dừng, chiếu tiếp, chiếu từ đầu. */
  controlMedia(id: string, action: MediaAction): Promise<void>
}

const at = (id: string, rest = '') => `/media/${encodeURIComponent(id)}${rest}`

export const realMediaControls: MediaControls = {
  async uploadMedia(file, name, onPercent) {
    try {
      return mediaAddedSchema.parse(await uploadFile(`/media?name=${encodeURIComponent(name)}`, file, token.get(), onPercent))
    } catch (error) {
      throw new ServiceError(error instanceof Error ? error.message : 'Chưa gửi được file, hãy thử lại')
    }
  },
  addMedia: (id) => fetchAs(mediaAddedSchema, 'POST', at(id, '/scene')),
  takeOutMedia: (id) => act('DELETE', at(id, '/scene')),
  removeMedia: (id) => act('DELETE', at(id)),
  loopMedia: (id, loop) => act('PUT', at(id), { loop }),
  controlMedia: (id, action) => act('POST', at(id, '/action'), { action }),
}
