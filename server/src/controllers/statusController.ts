import type { Request, Response } from 'express'
import type { StatusService } from '../services/statusService'

export function createStatusController(statusService: Pick<StatusService, 'getStatus'>) {
  return {
    /** GET /api/status: công khai, không cần đăng nhập. */
    getStatus(_req: Request, res: Response): void {
      res.json(statusService.getStatus())
    },
  }
}

export type StatusController = ReturnType<typeof createStatusController>
