import type { Request, Response } from 'express'
import { describe, expect, it, vi } from 'vitest'
import { ServiceError } from '../lib/serviceError'
import { createActionsController, type ActionsDeps } from './actionsController'

function setup(stopStream: () => Promise<unknown>) {
  const stopAll = vi.fn(async () => {})
  const controller = createActionsController({ obs: { stopStream }, restream: { stopAll } } as unknown as ActionsDeps)
  const res = { status: vi.fn(), json: vi.fn() }
  res.status.mockReturnValue(res)
  const press = () => controller.stopStream({} as Request, res as unknown as Response, vi.fn())
  return { stopAll, res, press }
}

describe('DỪNG PHÁT (POST /api/obs/stream/stop)', () => {
  it('tắt luôn Facebook/YouTube, để lần phát sau không tự lên mạng (Daniel chốt 24/12)', async () => {
    const state = { streaming: false }
    const { stopAll, res, press } = setup(async () => state)
    await press()
    expect(stopAll).toHaveBeenCalledOnce()
    expect(res.json).toHaveBeenCalledWith(state)
  })

  it('OBS không dừng được: vẫn tắt Facebook/YouTube và báo lỗi', async () => {
    const { stopAll, res, press } = setup(async () => {
      throw new ServiceError('conflict', 'OBS chưa dừng')
    })
    await press()
    expect(stopAll).toHaveBeenCalledOnce()
    expect(res.status).toHaveBeenCalledWith(409)
    expect(res.json).toHaveBeenCalledWith({ error: 'OBS chưa dừng' })
  })
})
