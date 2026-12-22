import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_STANDBY_LOOK } from '../../../shared/protocol'
import { createApp } from '../app'
import { createStandbyController } from '../controllers/standbyController'
import { createStandbyService } from '../services/standbyService'
import { createFeatureRoutes, type FeatureControllers } from './featureRoutes'

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9])
let dir: string
let server: Server
let base: string

/** Controller khác không dùng tới trong test này. */
const unused = new Proxy({}, { get: () => () => {} })

beforeEach(async () => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'route-cho-'))
  writeFileSync(path.join(dir, 'video-5.mp4'), '0123456789')
  const standby = createStandbyService({ dir, getLook: () => DEFAULT_STANDBY_LOOK, isStreaming: () => true })
  const controllers = { settings: unused, lyrics: unused, devices: unused, standby: createStandbyController(standby) } as unknown as FeatureControllers
  const routes = createFeatureRoutes(controllers, (req, res, next) => {
    if (req.headers.authorization === 'Bearer dung') next()
    else res.status(401).json({ error: 'Chưa đăng nhập' })
  })
  server = createServer(createApp({ apiRoutes: [routes] }))
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
})
afterEach(async () => {
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
  rmSync(dir, { recursive: true, force: true })
})

const send = (method: string, url: string, type: string, token = '') =>
  fetch(base + url, { method, headers: { 'Content-Type': type, Authorization: `Bearer ${token}` }, body: method === 'DELETE' ? undefined : new Uint8Array(PNG) })

describe('route màn chờ', () => {
  it('tải lên / bỏ file đều cần quyền điều khiển', async () => {
    for (const [method, url, type] of [
      ['PUT', '/standby-image', 'image/png'],
      ['DELETE', '/standby-image', 'image/png'],
      ['PUT', '/standby-logo', 'image/png'],
      ['DELETE', '/standby-logo', 'image/png'],
      ['POST', '/standby-video', 'video/mp4'],
    ]) {
      expect((await send(method, url, type)).status, `${method} ${url}`).toBe(401)
    }
  })

  it('TV đọc không cần quyền; video trả được từng đoạn', async () => {
    expect((await send('PUT', '/standby-logo', 'image/png', 'dung')).status).toBe(200)
    expect((await fetch(`${base}/standby-logo`)).headers.get('content-type')).toBe('image/png')
    const part = await fetch(`${base}/standby-video`, { headers: { Range: 'bytes=2-4' } })
    expect(part.status).toBe(206)
    expect(await part.text()).toBe('234')
  })

  it('đang phát sóng → từ chối video kèm câu giải thích', async () => {
    const res = await send('POST', '/standby-video', 'video/mp4', 'dung')
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: expect.stringContaining('Đang phát sóng') })
  })
})
