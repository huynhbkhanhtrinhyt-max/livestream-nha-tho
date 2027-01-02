import { beforeEach, describe, expect, it } from 'vitest'
import type { VoteAction } from './vote'
import { createVoteBook, type VoteBook } from './voteBook'
import { parseNames, repeatedNames } from './voteRules'

let book: VoteBook
let n = 0
const act = (...actions: VoteAction[]) => actions.forEach(book.act)
const idOf = (name: string) => book.current()!.candidates.find((person) => person.name === name)!.id
const vote = (name: string, times = 1, by: 1 | -1 = 1) => {
  for (let i = 0; i < times; i++) act({ do: 'vote', id: idOf(name), by })
}
const rows = () => book.board()!.rows.map(({ name, votes, rank, result }) => [name, votes, rank, result])

beforeEach(() => {
  n = 0
  book = createVoteBook({ newId: () => `id-${++n}` })
  act({ do: 'create', title: 'Ban Chấp sự' }, { do: 'add', names: ['An', 'Bình', 'Chi', 'Dũng'] })
})

describe('kiểm phiếu', () => {
  it('bấm tên là +1, nhiều phiếu hơn thì lên trên; danh sách người bấm giữ nguyên thứ tự', () => {
    vote('Chi', 2)
    vote('An')
    expect(rows()).toEqual([['Chi', 2, 1, null], ['An', 1, 2, null], ['Bình', 0, 3, null], ['Dũng', 0, 3, null]])
    expect(book.current()!.candidates.map(({ name }) => name)).toEqual(['An', 'Bình', 'Chi', 'Dũng'])
  })
  it('trừ không xuống dưới 0 và không tốn 1 bước hoàn tác', () => {
    vote('An', 1)
    vote('An', 3, -1)
    act({ do: 'undo' })
    expect(rows()[0]).toEqual(['An', 1, 1, null])
  })
  it('Ctrl+Z lùi nhiều bước, lỡ xoá tên thì về cả số phiếu', () => {
    vote('Chi', 3)
    act({ do: 'remove', id: idOf('Chi') })
    expect(rows()).toHaveLength(3)
    act({ do: 'undo' })
    expect(rows()[0]).toEqual(['Chi', 3, 1, null])
    act({ do: 'undo' }, { do: 'undo' })
    expect(rows()[0]).toEqual(['Chi', 1, 1, null])
  })
  it('Ctrl+Y làm lại bước vừa hoàn tác; bấm phiếu mới thì hết làm lại', () => {
    vote('An', 3)
    act({ do: 'undo' }, { do: 'undo' }, { do: 'redo' })
    expect(rows()[0]).toEqual(['An', 2, 1, null])
    expect(book.state(false)).toMatchObject({ canUndo: true, canRedo: true })
    vote('Chi')
    act({ do: 'redo' })
    expect(book.state(false).canRedo).toBe(false)
    expect(rows()[0]).toEqual(['An', 2, 1, null])
  })
  it('sửa tên giữ nguyên phiếu và chỗ đứng, hoàn tác được; tên y như cũ thì không tốn bước', () => {
    vote('Bình', 2)
    const id = idOf('Bình')
    act({ do: 'rename', id, name: 'Bính' }, { do: 'rename', id, name: 'Bính' })
    expect(book.current()!.candidates[1]).toEqual({ id, name: 'Bính', votes: 2 })
    act({ do: 'undo' })
    expect(rows()[0]).toEqual(['Bình', 2, 1, null])
  })
  it('hết bước thì hoàn tác không làm gì', () => {
    for (let i = 0; i < 10; i++) act({ do: 'undo' })
    expect(book.state(false)).toMatchObject({ canUndo: false, current: { candidates: [] } })
  })
})

describe('kết thúc', () => {
  it('chỉ tô sáng sau khi kết thúc; đã kết thúc thì không bấm phiếu được nữa', () => {
    act({ do: 'edit', seats: 2 })
    vote('An', 3)
    vote('Chi', 2)
    vote('Bình')
    expect(rows().every(([, , , result]) => result === null)).toBe(true)
    act({ do: 'finish', on: true })
    expect(rows().map(([name, , , result]) => [name, result])).toEqual([['An', 'elected'], ['Chi', 'elected'], ['Bình', null], ['Dũng', null]])
    expect(() => vote('An')).toThrow('Đã kết thúc')
    act({ do: 'undo' })
    vote('An')
    expect(rows()[0]).toEqual(['An', 4, 1, null])
  })
  it('bằng phiếu ngay vạch cuối: không tự chọn, người chắc chắn vẫn đắc cử', () => {
    act({ do: 'edit', seats: 2 })
    vote('An', 3)
    vote('Bình')
    vote('Chi')
    act({ do: 'finish', on: true })
    expect(rows().map(([name, , , result]) => [name, result])).toEqual([['An', 'elected'], ['Bình', 'tied'], ['Chi', 'tied'], ['Dũng', null]])
  })
  it('chưa ai có phiếu thì không tô ai; cần bầu nhiều hơn số người thì ai có phiếu đều đắc cử', () => {
    act({ do: 'edit', seats: 9 }, { do: 'finish', on: true })
    expect(rows().every(([, , , result]) => result === null)).toBe(true)
    act({ do: 'undo' })
    vote('An')
    act({ do: 'finish', on: true })
    expect(rows().filter(([, , , result]) => result === 'elected')).toHaveLength(1)
  })
})

it('phần trăm và quá bán theo số lá phiếu: đúng một nửa thì chưa quá bán', () => {
  act({ do: 'edit', ballots: 6 })
  vote('An', 4)
  vote('Bình', 3)
  expect(book.board()!.rows.slice(0, 2).map(({ percent, majority }) => [percent, majority])).toEqual([[66.7, true], [50, false]])
})

it('nhiều cuộc bầu: mỗi cuộc giữ phiếu và hoàn tác riêng, xoá cuộc đang mở thì về cuộc kế', () => {
  vote('An', 2)
  const first = book.current()!.id
  act({ do: 'create', title: 'Ban Thanh niên' })
  expect(book.state(false)).toMatchObject({ canUndo: false, elections: [{ title: 'Ban Thanh niên' }, { title: 'Ban Chấp sự' }] })
  act({ do: 'delete', id: book.current()!.id })
  expect(book.current()!.id).toBe(first)
  act({ do: 'undo' })
  expect(rows()[0]).toEqual(['An', 1, 1, null])
})

it('dán danh sách tên: bỏ số thứ tự, gạch đầu dòng, dòng trống; giữ tên có số', () => {
  expect(parseNames('1. Nguyễn Văn A\n2) Trần  Thị B\n\n- Lê C\r\n  • Phạm D \nBan 3')).toEqual(['Nguyễn Văn A', 'Trần Thị B', 'Lê C', 'Phạm D', 'Ban 3'])
})

it('nhắc trùng tên: không kể chữ hoa, khoảng trắng; khác dấu là người khác', () => {
  expect(repeatedNames(['nguyễn  văn an', 'Lê Tuấn', 'Lê Tuân', 'Lê Tuấn'], ['Nguyễn Văn An'])).toEqual(['nguyễn  văn an', 'Lê Tuấn'])
})
