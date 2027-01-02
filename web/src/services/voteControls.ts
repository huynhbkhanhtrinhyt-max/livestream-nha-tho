// Bầu cử: phần của ControlService (2/1/2027). Bản giả ở mockVotes.ts.
import type { VoteAction } from '@shared/protocol'
import { apiDownload } from '@/lib/api'
import { act, token } from './controlApi'
import { ServiceError } from './types'

export interface VoteControls {
  /** Tạo / mở / xoá cuộc bầu, thêm / xoá tên, cộng / trừ phiếu, kết thúc, hoàn tác. */
  voteAction(action: VoteAction): Promise<void>
  /** Đưa bảng xếp hạng lên máy chiếu + live, hoặc hạ xuống. */
  showVotes(on: boolean): Promise<void>
  /** Tải kết quả thành file Excel. */
  downloadVotes(id: string, title: string): Promise<void>
}

/** Tên file Windows không nhận các ký tự này. */
export const voteFileName = (title: string): string => `Ket qua - ${title.replace(/[\\/:*?"<>|]/g, ' ').trim()}.xlsx`

export const realVoteControls: VoteControls = {
  voteAction: (action) => act('POST', '/votes/action', action),
  showVotes: (on) => act('PUT', '/votes/show', { on }),
  async downloadVotes(id, title) {
    try {
      await apiDownload(`/votes/${id}/excel`, token.get(), voteFileName(title))
    } catch (error) {
      throw new ServiceError(error instanceof Error ? error.message : 'Chưa tải được file, thử lại sau.')
    }
  },
}
