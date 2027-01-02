// Nối Bầu cử (voteService.ts) với file lưu và đường lên hình của bài tự chiếu.
import { VOTES_FILE } from './config'
import { readJsonFile, writeJsonFile } from './lib/jsonFile'
import type { LiveServices } from './liveServices'
import { createVoteService, storedVotesSchema, VOTE_SHOW_ID } from './services/voteService'
import { EMPTY_VOTE_DATA } from '../../shared/voteBook'

export function createLiveVotes({ decks, stage }: Pick<LiveServices, 'decks' | 'stage'>, onChange: () => void) {
  return createVoteService({
    initial: readJsonFile(VOTES_FILE, storedVotesSchema, EMPTY_VOTE_DATA),
    save: (data) => writeJsonFile(VOTES_FILE, data),
    show: decks.slideDeck.playOwn,
    redraw: (show) => stage.own.play(show, 1),
    stop: () => decks.slideDeck.stop('freeshow'),
    showing: () => stage.own.showId() === VOTE_SHOW_ID,
    onChange,
  })
}
