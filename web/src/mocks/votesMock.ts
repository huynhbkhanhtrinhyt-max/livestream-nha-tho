// Cuộc bầu cử giả 4 người; ?vote=20 thì 20 người (thử chia cột). Dùng chung sổ kiểm phiếu với server.
import { createVoteBook } from '@shared/voteBook'

const NAMES = ['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Hoàng Chi', 'Phạm Quốc Dũng', 'Võ Thị Ngọc Em', 'Đỗ Minh Phúc', 'Hồ Thanh Giang', 'Bùi Thị Hạnh', 'Lý Văn Ích', 'Mai Xuân Khoa']
const many = Number(new URLSearchParams(window.location.search).get('vote')) || 4
let made = 0
export const mockVoteBook = createVoteBook({
  newId: () => `mock-${++made}`,
  initial: {
    currentId: 'mock-bau',
    elections: [{ id: 'mock-bau', title: 'Bầu Ban Chấp sự 2027', createdAt: Date.now(), seats: null, ballots: null, finished: false, candidates: Array.from({ length: many }, (_, i) => ({ id: `mock-nguoi-${i}`, name: `${NAMES[i % NAMES.length]}${i >= NAMES.length ? ` ${Math.floor(i / NAMES.length) + 1}` : ''}`, votes: (i * 7) % 23 })) }],
  },
})
