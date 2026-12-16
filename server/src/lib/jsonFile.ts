// Đọc/ghi file JSON trong data/ (gitignore). Ghi qua file tạm rồi đổi tên để mất điện giữa chừng không hỏng file.
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { z } from 'zod'
import { log } from './log'

/**
 * Đọc file JSON theo schema. Chưa có file → `fallback`. File hỏng → giữ bản sao `<tên>.hong` để anh Daniel xem lại
 * rồi dùng `fallback` (không làm sập server).
 */
export function readJsonFile<T>(file: string, schema: z.ZodType<T>, fallback: T): T {
  if (!existsSync(file)) return fallback
  try {
    const parsed = schema.safeParse(JSON.parse(readFileSync(file, 'utf8')))
    if (parsed.success) return parsed.data
  } catch {
    // JSON hỏng: xử lý như dữ liệu sai bên dưới
  }
  copyFileSync(file, `${file}.hong`)
  log.warn(`File ${path.basename(file)} bị hỏng, đã lưu bản sao ${path.basename(file)}.hong và dùng giá trị mặc định`)
  return fallback
}

export function writeJsonFile(file: string, data: unknown): void {
  mkdirSync(path.dirname(file), { recursive: true })
  const temp = `${file}.tmp`
  writeFileSync(temp, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
  renameSync(temp, file)
}
