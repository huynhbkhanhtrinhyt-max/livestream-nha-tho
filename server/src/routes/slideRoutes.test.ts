import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import express from 'express'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createSlideLinks } from '../services/projectors/slideLinks'
import { createSlideRoutes } from './slideRoutes'

let dir = ''
let server: Server
let base = ''
const links = createSlideLinks('khoa')

beforeEach(async () => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'live-slide-'))
  const app = express()
  app.use('/api', createSlideRoutes(links, async (file, index) => Buffer.from(`${path.basename(file)}#${index}`)))
  server = await new Promise((resolve) => {
    const started = app.listen(0, '127.0.0.1', () => resolve(started))
  })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterEach(async () => {
  await new Promise((resolve) => server.close(resolve))
  rmSync(dir, { recursive: true, force: true })
})

describe('link hình của kiểu "Máy này" (29/12)', () => {
  it('ảnh slide: đúng mã mới có; đường dẫn không nằm trong link', async () => {
    const url = links.photo('C:\\Le\\Bài A.pptx', 3, '1')
    expect(url).not.toContain('Le')
    const reply = await fetch(base + url)
    expect(reply.headers.get('content-type')).toContain('image/jpeg')
    expect(await reply.text()).toBe('Bài A.pptx#3')
    expect((await fetch(base + url.replace('khoa', 'sai'))).status).toBe(404)
  })

  it('video nền: trả từng đoạn được; file chưa được đưa ra, mã bậy thì không có', async () => {
    const file = path.join(dir, 'nen.mp4')
    writeFileSync(file, '0123456789')
    const { background } = links.show({ info: {} as never, items: [], color: null, background: { path: file, kind: 'video', loop: true } })
    const part = await fetch(base + background?.url, { headers: { Range: 'bytes=2-4' } })
    expect(part.status).toBe(206)
    expect(await part.text()).toBe('234')
    expect((await fetch(`${base}/api/slide-file/0123456789abcdef?key=khoa`)).status).toBe(404)
    expect((await fetch(`${base}/api/slide-file/..%2F..%2Fdata?key=khoa`)).status).toBe(400)
  })
})
