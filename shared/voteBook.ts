// Sổ kiểm phiếu: mọi cuộc bầu, các thao tác và hoàn tác nhiều bước. Dùng chung cho server (voteService.ts) và dữ liệu giả. Không có quyền bấm gì ở đây, chỉ tính.
import { MAX_CANDIDATES, MAX_ELECTIONS, type Election, type VoteAction, type VoteBoard, type VoteState } from './vote'
import { voteBoard } from './voteRules'

/** Bấm nhầm thì lùi được chừng này bước. */
const MAX_UNDO = 300

export interface VoteData {
  currentId: string | null
  elections: Election[]
}
export const EMPTY_VOTE_DATA: VoteData = { currentId: null, elections: [] }

/** Câu hiện thẳng cho người vận hành. */
export class VoteError extends Error {}

const FINISHED = 'Đã kết thúc kiểm phiếu. Bấm Kiểm phiếu tiếp rồi mới sửa được.'
const REMOVED = 'Tên này vừa bị xoá khỏi danh sách.'

export function createVoteBook({ initial = EMPTY_VOTE_DATA, newId }: { initial?: VoteData; newId: () => string }) {
  let data = initial
  /** Cuộc bầu trước mỗi thao tác. Đổi sang cuộc khác thì hoàn tác tính theo cuộc đang mở. */
  const past = new Map<string, Election[]>()
  /** Các bước vừa hoàn tác, để làm lại. Bấm việc mới là bỏ. */
  const future = new Map<string, Election[]>()

  const current = (): Election | null => data.elections.find(({ id }) => id === data.currentId) ?? null
  function opened(): Election {
    const election = current()
    if (!election) throw new VoteError('Chưa có cuộc bầu nào. Bấm Tạo cuộc bầu trước.')
    return election
  }
  const put = (next: Election) => void (data = { ...data, elections: data.elections.map((old) => (old.id === next.id ? next : old)) })
  function change(next: Partial<Election>): void {
    const before = opened()
    past.set(before.id, [...(past.get(before.id) ?? []), before].slice(-MAX_UNDO))
    future.delete(before.id)
    put({ ...before, ...next })
  }
  /** Lấy 1 bước từ chồng này, cất bản đang có sang chồng kia. */
  function step(from: Map<string, Election[]>, to: Map<string, Election[]>): void {
    const now = opened()
    const next = from.get(now.id)?.pop()
    if (!next) return
    to.set(now.id, [...(to.get(now.id) ?? []), now])
    put(next)
  }
  function counting(): Election {
    const election = opened()
    if (election.finished) throw new VoteError(FINISHED)
    return election
  }

  function act(action: VoteAction): void {
    switch (action.do) {
      case 'create': {
        if (data.elections.length >= MAX_ELECTIONS) throw new VoteError('Đã lưu nhiều cuộc bầu quá. Xoá bớt cuộc cũ rồi tạo lại.')
        const election: Election = { id: newId(), title: action.title, createdAt: Date.now(), seats: null, ballots: null, finished: false, candidates: [] }
        data = { currentId: election.id, elections: [election, ...data.elections] }
        return
      }
      case 'open':
        if (!data.elections.some(({ id }) => id === action.id)) throw new VoteError('Cuộc bầu này đã bị xoá.')
        data = { ...data, currentId: action.id }
        return
      case 'delete': {
        const elections = data.elections.filter(({ id }) => id !== action.id)
        past.delete(action.id)
        future.delete(action.id)
        data = { elections, currentId: data.currentId === action.id ? (elections[0]?.id ?? null) : data.currentId }
        return
      }
      case 'edit': {
        const { title, seats, ballots } = action
        return change({ ...(title !== undefined && { title }), ...(seats !== undefined && { seats }), ...(ballots !== undefined && { ballots }) })
      }
      case 'add': {
        const { candidates } = counting()
        if (candidates.length + action.names.length > MAX_CANDIDATES) throw new VoteError(`Mỗi cuộc bầu tối đa ${MAX_CANDIDATES} người.`)
        return change({ candidates: [...candidates, ...action.names.map((name) => ({ id: newId(), name, votes: 0 }))] })
      }
      case 'rename': {
        const { candidates } = counting()
        const person = candidates.find(({ id }) => id === action.id)
        if (!person) throw new VoteError(REMOVED)
        if (person.name === action.name) return
        return change({ candidates: candidates.map((other) => (other === person ? { ...person, name: action.name } : other)) })
      }
      case 'remove':
        return change({ candidates: counting().candidates.filter(({ id }) => id !== action.id) })
      case 'vote': {
        const { candidates } = counting()
        const person = candidates.find(({ id }) => id === action.id)
        if (!person) throw new VoteError(REMOVED)
        if (person.votes + action.by < 0) return
        return change({ candidates: candidates.map((other) => (other === person ? { ...person, votes: person.votes + action.by } : other)) })
      }
      case 'finish':
        return change({ finished: action.on })
      case 'undo':
        return step(past, future)
      case 'redo':
        return step(future, past)
    }
  }

  return {
    act,
    current,
    data: (): VoteData => data,
    find: (id: string): Election | null => data.elections.find((election) => election.id === id) ?? null,
    board: (): VoteBoard | null => {
      const election = current()
      return election && voteBoard(election)
    },
    state: (showing: boolean): VoteState => ({
      current: current(),
      elections: data.elections.map(({ id, title }) => ({ id, title })),
      canUndo: (past.get(data.currentId ?? '')?.length ?? 0) > 0,
      canRedo: (future.get(data.currentId ?? '')?.length ?? 0) > 0,
      showing,
    }),
  }
}
export type VoteBook = ReturnType<typeof createVoteBook>
