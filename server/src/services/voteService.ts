// Bầu cử (Daniel yêu cầu 2/1/2027): giữ sổ kiểm phiếu (shared/voteBook.ts), lưu data/votes.json sau mỗi lần bấm nên mất điện giữa chừng vẫn còn phiếu, và đưa bảng
// xếp hạng lên hình. Bảng đi đúng đường của bài phần mềm tự chiếu (ownShow.ts) nên máy chiếu, live và khung Xem live giống hệt nhau, không đụng gì tới OBS.
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { electionSchema, type VoteAction, type VoteBoard, type VoteState } from '../../../shared/protocol'
import { createVoteBook, VoteError, type VoteData } from '../../../shared/voteBook'
import { ServiceError } from '../lib/serviceError'
import { emptySlideInfo } from './freeshow/freeshowSlide'
import type { OwnShow } from './freeshow/showFiles'
import { voteSheet } from './voteSheet'

/** Mã bài của bảng bầu cử trong ownShow. */
export const VOTE_SHOW_ID = 'bau-cu'
export const storedVotesSchema = z.object({ currentId: z.string().nullable(), elections: z.array(electionSchema) })

export interface VoteServiceDeps {
  initial: VoteData
  save: (data: VoteData) => void
  /** Đưa bảng lên hình, hạ slide đang chiếu xuống sau (slideDeck.playOwn). */
  show: (show: OwnShow) => Promise<void>
  /** Bảng đang trên hình thì vẽ số mới. */
  redraw: (show: OwnShow) => void
  stop: () => Promise<void>
  showing: () => boolean
  onChange: () => void
}

const toShow = (board: VoteBoard): OwnShow => ({
  id: VOTE_SHOW_ID,
  name: board.title,
  slides: [{ info: { ...emptySlideInfo(), text: board.title, index: 1, total: 1, isFirst: true, showName: board.title, showing: true }, items: [], color: null, background: null, vote: board }],
})

export function createVoteService({ initial, save, show, redraw, stop, showing, onChange }: VoteServiceDeps) {
  const book = createVoteBook({ initial, newId: () => randomBytes(6).toString('hex') })
  return {
    getState: (): VoteState => book.state(showing()),
    async act(action: VoteAction): Promise<void> {
      try {
        book.act(action)
      } catch (error) {
        if (error instanceof VoteError) throw new ServiceError('conflict', error.message)
        throw error
      }
      save(book.data())
      const board = book.board()
      if (showing()) {
        if (board) redraw(toShow(board))
        else await stop()
      }
      onChange()
    },
    async setShowing(on: boolean): Promise<void> {
      const board = book.board()
      if (!on) {
        if (showing()) await stop()
      } else if (!board) throw new ServiceError('conflict', 'Chưa có cuộc bầu nào. Bấm Tạo cuộc bầu trước.')
      else await show(toShow(board))
      onChange()
    },
    sheet(id: string): Buffer {
      const election = book.find(id)
      if (!election) throw new ServiceError('bad-request', 'Cuộc bầu này đã bị xoá.')
      return voteSheet(election)
    },
  }
}
export type VoteService = ReturnType<typeof createVoteService>
