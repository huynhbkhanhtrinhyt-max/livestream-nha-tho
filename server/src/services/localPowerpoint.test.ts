import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLocalPowerpoint, RESTART_MS, type ReaderProcess } from './localPowerpoint'

/** Tiến trình đọc giả: bắn dữ liệu / thoát theo ý, ghi lại lệnh gửi vào. */
function fakeReader() {
  const on = new Map<string, () => void>()
  let data: (chunk: string) => void = () => {}
  const written: string[] = []
  const end = vi.fn()
  const proc: ReaderProcess = {
    stdin: { write: (text) => written.push(text), end, on: () => {} },
    stdout: { setEncoding: () => {}, on: (_event, listener) => void (data = listener) },
    on: (event, listener) => void on.set(event, listener),
  }
  return { proc, written, end, send: (chunk: string) => data(chunk), exit: () => on.get('exit')?.() }
}

function setup() {
  const readers: Array<ReturnType<typeof fakeReader>> = []
  const onSlide = vi.fn()
  const onClosed = vi.fn()
  const onTops = vi.fn()
  const onScreens = vi.fn()
  const spawnFn = () => {
    const reader = fakeReader()
    readers.push(reader)
    return reader.proc
  }
  return { ppt: createLocalPowerpoint({ onSlide, onClosed, onTops, onScreens, spawnFn }), readers, onSlide, onClosed, onTops, onScreens }
}
const line = (patch: object) => `${JSON.stringify({ open: true, text: 'Chúa là tình yêu', index: 3, total: 12, graphic: false, failed: false, ...patch })}\r\n`

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => vi.useRealTimers())

describe('localPowerpoint', () => {
  it('đọc từng dòng, kể cả dòng bị cắt làm đôi; dòng lạ thì bỏ qua', () => {
    const { ppt, readers, onSlide, onClosed } = setup()
    ppt.start()
    const text = line({})
    readers[0].send(text.slice(0, 20))
    expect(onSlide).not.toHaveBeenCalled()
    readers[0].send(`${text.slice(20)}linh tinh\r\n{"open":1}\r\n`)
    expect(onSlide).toHaveBeenCalledTimes(1)
    expect(onSlide).toHaveBeenCalledWith({ text: 'Chúa là tình yêu', index: 3, total: 12, graphic: false })
    readers[0].send(line({ open: false, text: '', index: null, total: null }))
    expect(onClosed).toHaveBeenCalledTimes(1)
  })

  it('cách xếp màn hình đổi (cắm / rút dây HDMI) thì báo 1 lần; lần đầu biết thì chưa tính là đổi (29/12)', () => {
    const { ppt, readers, onScreens } = setup()
    ppt.start()
    readers[0].send(line({ screens: '0,0,1920x1080 1920,0,1920x1080' }))
    readers[0].send(line({}))
    expect(onScreens).not.toHaveBeenCalled()
    readers[0].send(line({ screens: '0,0,1920x1080' }))
    readers[0].send(line({ screens: '0,0,1920x1080' }))
    expect(onScreens).toHaveBeenCalledTimes(1)
  })

  it('báo cửa sổ trình chiếu nằm trên cùng, trước khi báo slide; không hỏi được Windows thì null', () => {
    const { ppt, readers, onSlide, onClosed, onTops } = setup()
    ppt.start()
    const tops = [{ app: 'freeshow', screen: '\\\\?\\DISPLAY#HPN3507', handle: 1234, window: 'Output 1:Chrome_WidgetWin_1:FreeShow.exe', off: true }]
    readers[0].send(line({ tops, main: 'Ngài Đến' }))
    expect(onTops).toHaveBeenLastCalledWith(tops, false, null)
    readers[0].send(line({ tops, busy: true }))
    expect(onTops).toHaveBeenLastCalledWith(tops, true, null)
    readers[0].send(line({ tops, show: 'C:\\Le\\1. Bài.pptx' }))
    expect(onTops).toHaveBeenLastCalledWith(tops, false, 'C:\\Le\\1. Bài.pptx')
    expect(onSlide).toHaveBeenNthCalledWith(1, expect.objectContaining({ main: 'Ngài Đến' }))
    expect(onTops.mock.invocationCallOrder[0]).toBeLessThan(onSlide.mock.invocationCallOrder[0])
    readers[0].send(line({ open: false, tops: null }))
    expect(onTops).toHaveBeenLastCalledWith(null, false, null)
    expect(onClosed).toHaveBeenCalledTimes(1)
  })

  it('gửi lệnh chuyển slide; chưa chạy thì báo', () => {
    const { ppt, readers } = setup()
    expect(() => ppt.step('next')).toThrow(/Chờ vài giây/)
    ppt.start()
    ppt.step('next')
    ppt.step('previous')
    expect(readers[0].written).toEqual(['next\n', 'previous\n'])
  })

  it('máy 1 màn hình: giữ cửa sổ chiếu; phần đọc tự bật lại thì nhắc lại lệnh giữ', () => {
    const { ppt, readers } = setup()
    ppt.start()
    ppt.hold(true)
    ppt.hold(true)
    readers[0].exit()
    vi.advanceTimersByTime(RESTART_MS)
    expect(readers[1].written).toEqual(['hold\n'])
    ppt.hold(false)
    expect(readers[0].written).toEqual(['hold\n'])
    expect(readers[1].written).toEqual(['hold\n', 'release\n'])
  })

  it('tự thoát ngoài ý muốn: ẩn slide rồi bật lại; dừng thì đóng đường lệnh và không bật lại', () => {
    const { ppt, readers, onSlide, onClosed } = setup()
    ppt.start()
    ppt.start()
    expect(readers).toHaveLength(1)
    readers[0].exit()
    expect(onClosed).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(RESTART_MS)
    expect(readers).toHaveLength(2)
    ppt.stop()
    expect(readers[1].end).toHaveBeenCalled()
    readers[1].send(line({}))
    readers[1].exit()
    vi.advanceTimersByTime(RESTART_MS * 2)
    expect(readers).toHaveLength(2)
    expect(onSlide).not.toHaveBeenCalled()
  })
})
