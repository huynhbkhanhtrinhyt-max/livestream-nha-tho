import type { AddressInfo } from 'node:net'
import express from 'express'
import { describe, expect, it, vi } from 'vitest'
import { createControlPageRoute } from './controlPageRoute'

async function open(stopping: boolean) {
  const onOpened = vi.fn()
  const app = express()
  app.use(createControlPageRoute({ onOpened, isStopping: () => stopping }))
  app.use((_req, res) => void res.send('trang'))
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  try {
    const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/dieu-khien`)
    return { status: res.status, onOpened }
  } finally {
    server.close()
  }
}

describe('GET /dieu-khien trên máy chính', () => {
  it('mở trang: huỷ việc tắt đang chờ rồi trả trang như thường', async () => {
    const { status, onOpened } = await open(false)
    expect(status).toBe(200)
    expect(onOpened).toHaveBeenCalledTimes(1)
  })

  it('hệ thống đang tắt dở → 503 để biểu tượng khởi động lại từ đầu', async () => {
    const { status, onOpened } = await open(true)
    expect(status).toBe(503)
    expect(onOpened).not.toHaveBeenCalled()
  })
})
