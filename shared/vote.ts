// Bầu cử (Daniel yêu cầu 2/1/2027): kiểm phiếu trên màn hình điều khiển, bảng xếp hạng lên máy chiếu + live. Kiểu dữ liệu qua mạng; luật tính ở voteRules.ts,
// các thao tác + hoàn tác ở voteBook.ts. protocol.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'

export const MAX_CANDIDATES = 60
export const MAX_ELECTIONS = 50
const id = z.string().min(1).max(40)
const title = z.string().trim().min(1).max(80)
const personName = z.string().trim().min(1).max(80)
const count = z.number().int().min(1).max(100_000).nullable()

export const candidateSchema = z.object({ id, name: personName, votes: z.number().int().min(0) })
export const electionSchema = z.object({
  id,
  title,
  createdAt: z.number(),
  /** Số người cần bầu: kết thúc thì tô sáng chừng này người. null = không tô. */
  seats: count,
  /** Số lá phiếu hợp lệ, để tính phần trăm và quá bán. null = chỉ hiện số phiếu. */
  ballots: count,
  /** Đã bấm [Kết thúc kiểm phiếu]. */
  finished: z.boolean(),
  /** Theo thứ tự nhập. */
  candidates: z.array(candidateSchema),
})

/** 1 hàng trên bảng xếp hạng. */
export const voteRowSchema = z.object({
  id,
  name: z.string(),
  votes: z.number(),
  /** Bằng phiếu thì cùng hạng. */
  rank: z.number(),
  /** 0–100, 1 số lẻ; null = chưa nhập số lá phiếu. */
  percent: z.number().nullable(),
  /** Quá nửa số lá phiếu. */
  majority: z.boolean(),
  /** Chỉ có sau khi kết thúc. `tied`: bằng phiếu ngay vạch cuối, hội chúng phải biểu quyết lại. */
  result: z.enum(['elected', 'tied']).nullable(),
})
/** Thứ máy chiếu và live vẽ. Xếp theo hạng. */
export const voteBoardSchema = z.object({ id, title: z.string(), finished: z.boolean(), ballots: count, total: z.number(), rows: z.array(voteRowSchema) })

export const voteStateSchema = z.object({
  current: electionSchema.nullable(),
  /** Mọi cuộc bầu đã lưu, mới nhất trước. */
  elections: z.array(z.object({ id, title: z.string() })),
  canUndo: z.boolean(),
  /** Vừa hoàn tác, Ctrl + Y làm lại được. */
  canRedo: z.boolean().default(false),
  /** Bảng đang nằm trên máy chiếu + live. */
  showing: z.boolean(),
})
export const EMPTY_VOTES: VoteState = { current: null, elections: [], canUndo: false, canRedo: false, showing: false }

/** POST /api/votes/action */
export const voteActionSchema = z.discriminatedUnion('do', [
  z.object({ do: z.literal('create'), title }),
  z.object({ do: z.literal('open'), id }),
  z.object({ do: z.literal('delete'), id }),
  z.object({ do: z.literal('edit'), title: title.optional(), seats: count.optional(), ballots: count.optional() }),
  z.object({ do: z.literal('add'), names: z.array(personName).min(1).max(MAX_CANDIDATES) }),
  z.object({ do: z.literal('rename'), id, name: personName }),
  z.object({ do: z.literal('remove'), id }),
  z.object({ do: z.literal('vote'), id, by: z.union([z.literal(1), z.literal(-1)]) }),
  z.object({ do: z.literal('finish'), on: z.boolean() }),
  z.object({ do: z.literal('undo') }),
  z.object({ do: z.literal('redo') }),
])
/** PUT /api/votes/show */
export const voteShowBodySchema = z.object({ on: z.boolean() })
export const voteParamsSchema = z.object({ id })

export type Candidate = z.infer<typeof candidateSchema>
export type Election = z.infer<typeof electionSchema>
export type VoteRow = z.infer<typeof voteRowSchema>
export type VoteBoard = z.infer<typeof voteBoardSchema>
export type VoteState = z.infer<typeof voteStateSchema>
export type VoteAction = z.infer<typeof voteActionSchema>
