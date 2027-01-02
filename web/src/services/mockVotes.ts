// Bầu cử giả, cùng chữ ký với voteControls.ts. Dữ liệu ở mocks/votesMock.ts.
import { VoteError } from '@shared/voteBook'
import { saveFile } from '@/lib/api'
import { mockVoteBook as book } from '@/mocks/votesMock'
import { setLyrics, setMockVoteDisplay } from './mockLyricsState'
import { delay, update } from './mockStore'
import { ServiceError } from './types'
import { voteFileName, type VoteControls } from './voteControls'

let showing = false

/** Giống server: bảng lên hình bằng đường của bài tự chiếu, lúc nào cũng hiện. */
setMockVoteDisplay(({ local }) => {
  const board = book.board()
  const { mode, corner, size } = local.settings
  return showing && board ? { kind: 'show', size: mode === 'window' ? 'window' : 'full', corner, scale: size, key: 'bau-cu|0', slide: { items: [], color: null, background: null, vote: board } } : null
})

function push(): void {
  if (!book.board()) showing = false
  update((d) => ({ ...d, votes: book.state(showing) }))
  setLyrics((lyrics) => lyrics)
}

export const mockVotes: VoteControls = {
  async voteAction(action) {
    await delay(40)
    try {
      book.act(action)
    } catch (error) {
      throw error instanceof VoteError ? new ServiceError(error.message) : error
    }
    push()
  },
  async showVotes(on) {
    await delay(150)
    showing = on
    push()
  },
  async downloadVotes(_id, title) {
    saveFile(new Blob(['Dữ liệu giả']), voteFileName(title))
  },
}
