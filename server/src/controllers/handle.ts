// Bọc handler của controller: ServiceError → mã HTTP + câu tiếng Việt; lỗi khác → middleware lỗi chung (500).
import type { Request, RequestHandler, Response } from 'express'
import { ServiceError } from '../lib/serviceError'

export function handle(action: (req: Request, res: Response) => Promise<void> | void): RequestHandler {
  return async (req, res, next) => {
    try {
      await action(req, res)
    } catch (error) {
      if (error instanceof ServiceError) res.status(error.httpStatus).json({ error: error.message })
      else next(error)
    }
  }
}
