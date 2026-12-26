// Kiểm dữ liệu gửi lên bằng zod ngay ở route. Sai thì trả 400, controller nhận dữ liệu đã chuẩn hoá.
import type { RequestHandler } from 'express'
import type { z } from 'zod'

const INVALID = { error: 'Dữ liệu gửi lên không hợp lệ' }

export function validateBody(schema: z.ZodType): RequestHandler {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body ?? {})
    if (!parsed.success) {
      res.status(400).json(INVALID)
      return
    }
    req.body = parsed.data
    next()
  }
}

export function validateParams(schema: z.ZodType): RequestHandler {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.params)
    if (!parsed.success) {
      res.status(400).json(INVALID)
      return
    }
    res.locals.params = parsed.data
    next()
  }
}

/** `req.query` của Express 5 chỉ đọc được nên dữ liệu đã chuẩn hoá để ở `res.locals.query`. */
export function validateQuery(schema: z.ZodType): RequestHandler {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.query)
    if (!parsed.success) {
      res.status(400).json(INVALID)
      return
    }
    res.locals.query = parsed.data
    next()
  }
}
