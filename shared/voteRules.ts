// Luật xếp hạng của Bầu cử (hàm thuần).
import type { Election, VoteBoard, VoteRow } from './vote'

/** Xếp theo phiếu, bằng nhau thì ai nhập trước đứng trên. */
export function voteBoard({ id, title, finished, ballots, seats, candidates }: Election): VoteBoard {
  const sorted = candidates.map((person, order) => ({ ...person, order })).sort((a, b) => b.votes - a.votes || a.order - b.order)
  const total = candidates.reduce((sum, { votes }) => sum + votes, 0)
  /** Phiếu của người cuối được chọn; người ngay dưới cũng chừng đó thì chưa phân định được. */
  const last = seats ? (sorted[seats - 1]?.votes ?? 0) : 0
  const tie = seats !== null && sorted.length > seats && sorted[seats].votes === last
  const resultOf = (votes: number): VoteRow['result'] => {
    if (!finished || seats === null || votes === 0 || votes < last) return null
    return tie && votes === last ? 'tied' : 'elected'
  }
  return {
    id,
    title,
    finished,
    ballots,
    total,
    rows: sorted.map(({ id: person, name, votes }) => ({
      id: person,
      name,
      votes,
      rank: 1 + sorted.filter((other) => other.votes > votes).length,
      percent: ballots ? Math.round((votes / ballots) * 1000) / 10 : null,
      majority: ballots !== null && votes * 2 > ballots,
      result: resultOf(votes),
    })),
  }
}

/** Dán danh sách: mỗi dòng 1 người, bỏ số thứ tự / dấu gạch đầu dòng. */
export const parseNames = (text: string): string[] =>
  text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(\d+\s*[.)\-:]|[-•*+])\s*/, '').replace(/\s+/g, ' ').trim().slice(0, 80))
    .filter(Boolean)

const plain = (name: string): string => name.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()

/** Những tên trong `names` đã có trong danh sách, hoặc gõ 2 lần. Chỉ để nhắc: có thể có 2 người trùng tên thật. */
export function repeatedNames(names: string[], taken: string[]): string[] {
  const seen = new Set(taken.map(plain))
  return names.filter((name) => {
    const again = seen.has(plain(name))
    seen.add(plain(name))
    return again
  })
}
