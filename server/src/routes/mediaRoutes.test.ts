import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { Readable } from 'node:stream'
import express, { type RequestHandler } from 'express'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMediaController } from '../controllers/mediaController'
import { ServiceError } from '../lib/serviceError'
import type { MediaService } from '../services/media/mediaService'
import { createMediaRoutes } from './mediaRoutes'

let server: Server
let base = ''
const media = {
  upload: vi.fn(async (body: Readable, name: string) => {
    if (name === 'to.mp4') throw new ServiceError('bad-request', 'File quá lớn')
    let bytes = 0
    for await (const chunk of body) bytes += (chunk as Buffer).length
    return { item: { name, bytes }, scene: null }
  }),
  setLoop: vi.fn(async () => {}),
  control: vi.fn(async () => {}),
  takeOut: vi.fn(async () => {}),
  remove: vi.fn(async () => {}),
}
const requireControl: RequestHandler = (req, res, next) => (req.get('authorization') === 'Bearer dung' ? next() : void res.status(403).json({ error: 'Hết phiên' }))
const send = (method: string, path: string, body?: Blob | string, type = 'video/mp4', token = 'dung') =>
  fetch(`${base}${path}`, { method, body, headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': type }) } })

beforeEach(async () => {
  vi.clearAllMocks()
  const app = express()
  app.use(express.json({ limit: '32kb' }))
  app.use('/api', createMediaRoutes(createMediaController(media as unknown as MediaService), requireControl))
  server = createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
})
afterEach(() => void server.close())

describe('mediaRoutes', () => {
  it('mọi đường đều cần phiên điều khiển', async () => {
    const paths: Array<[string, string]> = [
      ['POST', '/media?name=a.mp4'], ['PUT', '/media/mabc123'], ['DELETE', '/media/mabc123'],
      ['POST', '/media/mabc123/scene'], ['DELETE', '/media/mabc123/scene'], ['POST', '/media/mabc123/action'],
    ]
    for (const [method, path] of paths) expect((await send(method, path, undefined, '', 'sai')).status).toBe(403)
    expect(media.upload).not.toHaveBeenCalled()
  })

  it('tải lên file lớn hơn 32 KB, tên tiếng Việt còn nguyên; thiếu tên thì 400', async () => {
    const res = await send('POST', `/media?name=${encodeURIComponent('Mở đầu & kết.mp4')}`, new Blob([new Uint8Array(200_000)]))
    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ item: { name: 'Mở đầu & kết.mp4', bytes: 200_000 }, scene: null })
    expect((await send('POST', '/media', new Blob(['a']))).status).toBe(400)
  })

  it('từ chối thì trình duyệt vẫn nhận được câu báo', async () => {
    const res = await send('POST', '/media?name=to.mp4', new Blob([new Uint8Array(300_000)]))
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'File quá lớn' })
  })

  it('lặp, tạm dừng: kiểm dữ liệu gửi lên', async () => {
    const json = 'application/json'
    expect((await send('PUT', '/media/mabc123', '{"loop":true}', json)).status).toBe(204)
    expect(media.setLoop).toHaveBeenCalledWith('mabc123', true)
    expect((await send('POST', '/media/mabc123/action', '{"action":"xoa"}', json)).status).toBe(400)
    expect((await send('DELETE', '/media/..%2F..%2Fx')).status).toBe(400)
    expect(media.remove).not.toHaveBeenCalled()
  })
})
