// Trên máy chính có phần mềm nào đang nghe cổng này không (vd API của FreeShow). Chỉ nối thử rồi ngắt, không gửi gì.
import { connect } from 'node:net'

export const isPortOpen = (port: number, timeoutMs = 500): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = connect({ port, host: '127.0.0.1' })
    const done = (open: boolean) => {
      socket.destroy()
      resolve(open)
    }
    socket.setTimeout(timeoutMs, () => done(false))
    socket.once('connect', () => done(true))
    socket.once('error', () => done(false))
  })
