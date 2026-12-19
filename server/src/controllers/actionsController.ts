// Các nút của trang điều khiển: OBS, chữ chạy, Facebook/YouTube, kết nối lại TV, tắt hệ thống, cập nhật phần mềm.
// Body/params đã được route kiểm bằng zod; ở đây chỉ gọi service và chọn mã HTTP.
import type { Request, Response } from 'express'
import type { RestreamTarget } from '../../../shared/protocol'
import type { ObsService } from '../services/obsService'
import type { RestreamService } from '../services/restreamService'
import type { SystemService } from '../services/systemService'
import type { TickerService } from '../services/tickerService'
import type { UpdateService } from '../services/updateService'
import { handle } from './handle'

export interface ActionsDeps {
  obs: Pick<ObsService, 'startStream' | 'stopStream' | 'setScene' | 'launch'>
  ticker: Pick<TickerService, 'show' | 'hide'>
  restream: Pick<RestreamService, 'start' | 'stop'>
  system: Pick<SystemService, 'shutdown'>
  update: Pick<UpdateService, 'check' | 'start'>
  restartTvs: () => void
}

const target = (res: Response) => (res.locals.params as { target: RestreamTarget }).target

export function createActionsController({ obs, ticker, restream, system, update, restartTvs }: ActionsDeps) {
  return {
    startStream: handle(async (_req, res) => void res.json(await obs.startStream())),
    stopStream: handle(async (_req, res) => void res.json(await obs.stopStream())),
    setScene: handle(async (req: Request, res) => void res.json(await obs.setScene((req.body as { sceneName: string }).sceneName))),
    launchObs: handle(async (_req, res) => void res.json(await obs.launch())),

    showTicker: handle((req: Request, res) => {
      const { text, repeat } = req.body as { text: string; repeat: number }
      res.json(ticker.show(text, repeat))
    }),
    hideTicker: handle((_req, res) => {
      ticker.hide()
      res.status(204).end()
    }),

    startRestream: handle((_req, res) => void res.json(restream.start(target(res)))),
    stopRestream: handle(async (_req, res) => void res.json(await restream.stop(target(res)))),

    restartTvs: handle((_req, res) => {
      restartTvs()
      res.status(204).end()
    }),
    shutdown: handle(async (_req, res) => {
      await system.shutdown()
      res.status(202).end()
    }),
    checkUpdate: handle(async (_req, res) => void res.json(await update.check())),
    startUpdate: handle(async (_req, res) => {
      await update.start()
      res.status(202).end()
    }),
  }
}

export type ActionsController = ReturnType<typeof createActionsController>
