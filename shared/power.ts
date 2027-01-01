// Sức máy chính (Daniel yêu cầu 1/1/2027): nút nhỏ trên đầu màn hình điều khiển. Mức chung đi theo dashboard; từng phần mềm + card màn hình chỉ đo khi bảng đang
// mở (GET /api/power). protocol.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'

/** `ok` chạy tốt · `busy` hơi nặng · `heavy` quá tải, hình dễ giật. */
export const powerLevelSchema = z.enum(['ok', 'busy', 'heavy'])

export const powerSchema = z.object({
  level: powerLevelSchema,
  /** Phần trăm CPU cả máy. */
  cpu: z.number().int().min(0).max(100),
  ramUsedGb: z.number(),
  ramGb: z.number(),
})

/** GET /api/power. `cpu` của từng phần mềm tính trên cả máy. */
export const powerDetailSchema = z.object({
  /** Phần trăm card màn hình; null = máy không đo được. */
  gpu: z.number().int().min(0).max(100).nullable(),
  apps: z.array(z.object({ name: z.string(), cpu: z.number(), ramMb: z.number() })),
})

export const POWER_UNKNOWN: Power = { level: 'ok', cpu: 0, ramUsedGb: 0, ramGb: 0 }

export type PowerLevel = z.infer<typeof powerLevelSchema>
export type Power = z.infer<typeof powerSchema>
export type PowerDetail = z.infer<typeof powerDetailSchema>
