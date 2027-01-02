import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeEach, expect, it, vi } from 'vitest'
import { EMPTY_VOTE_DATA, type VoteData } from '../../../shared/voteBook'
import { withZip } from '../lib/zipText'
import type { OwnShow } from './freeshow/showFiles'
import { createVoteService, VOTE_SHOW_ID, type VoteService } from './voteService'

let shown: OwnShow | null
let saved: VoteData
let votes: VoteService
const save = vi.fn((data: VoteData) => void (saved = data))
const boot = (initial: VoteData = EMPTY_VOTE_DATA) =>
  createVoteService({
    initial,
    save,
    show: async (show) => void (shown = show),
    redraw: (show) => void (shown = show),
    stop: async () => void (shown = null),
    showing: () => shown?.id === VOTE_SHOW_ID,
    onChange: () => {},
  })
const first = () => votes.getState().current!.candidates[0].id

beforeEach(async () => {
  shown = null
  save.mockClear()
  votes = boot()
  await votes.act({ do: 'create', title: 'Ban <Chấp sự> & Trị sự' })
  await votes.act({ do: 'add', names: ['An', 'Bình'] })
})

it('chưa bấm Chiếu thì không có gì lên hình; đang chiếu thì mỗi phiếu vẽ lại ngay', async () => {
  await votes.act({ do: 'vote', id: first(), by: 1 })
  expect(shown).toBeNull()
  await votes.setShowing(true)
  await votes.act({ do: 'vote', id: first(), by: 1 })
  expect(shown!.slides[0].vote).toMatchObject({ total: 2, rows: [{ name: 'An', votes: 2 }, { name: 'Bình', votes: 0 }] })
  await votes.setShowing(false)
  expect(votes.getState().showing).toBe(false)
})

it('đang chiếu slide khác thì dừng bảng bầu cử không đụng tới slide đó', async () => {
  shown = { id: 'bai-hat', name: 'Bài hát', slides: [] }
  await votes.setShowing(false)
  expect(shown.id).toBe('bai-hat')
})

it('mất điện giữa chừng: bật lại còn nguyên phiếu', async () => {
  await votes.act({ do: 'vote', id: first(), by: 1 })
  votes = boot(saved)
  expect(votes.getState().current).toMatchObject({ candidates: [{ name: 'An', votes: 1 }, { name: 'Bình', votes: 0 }] })
})

it('xoá cuộc bầu đang chiếu thì hạ bảng xuống; làm sai thì báo câu tiếng Việt', async () => {
  await votes.setShowing(true)
  await votes.act({ do: 'delete', id: votes.getState().current!.id })
  expect(shown).toBeNull()
  await expect(votes.setShowing(true)).rejects.toThrow('Chưa có cuộc bầu nào')
  await expect(votes.act({ do: 'vote', id: 'x', by: 1 })).rejects.toThrow('Chưa có cuộc bầu nào')
})

it('file Excel có đủ tên, phiếu; ký tự đặc biệt không làm hỏng file', async () => {
  await votes.act({ do: 'vote', id: first(), by: 1 })
  const dir = mkdtempSync(path.join(os.tmpdir(), 'bau-cu-'))
  const file = path.join(dir, 'kq.xlsx')
  writeFileSync(file, votes.sheet(votes.getState().current!.id))
  const sheet = await withZip(file, async (entries, read) => read(entries.find(({ name }) => name.endsWith('sheet1.xml'))!))
  rmSync(dir, { recursive: true })
  expect(sheet).toContain('Ban &lt;Chấp sự&gt; &amp; Trị sự')
  expect(sheet).toContain('<v>1</v>')
})
