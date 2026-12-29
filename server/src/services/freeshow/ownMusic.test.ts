import { describe, expect, it, vi } from 'vitest'
import { createOwnMusic } from './ownMusic'

function setup() {
  let say: (chunk: string) => void = () => {}
  const sent: unknown[] = []
  const end = vi.fn()
  const spawnFn = vi.fn(() => ({
    stdin: { write: (line: string) => void sent.push(JSON.parse(line)), end, on: () => {} },
    stdout: { setEncoding: () => {}, on: (_event: 'data', listener: (chunk: string) => void) => void (say = listener) },
    on: () => {},
  }))
  return { music: createOwnMusic({ spawnFn }), sent, spawnFn, end, say: (line: object) => say(`${JSON.stringify(line)}\n`) }
}

describe('tự phát nhạc khi FreeShow đang tắt (Daniel chốt 29/12)', () => {
  it('chỉ bật bộ phát nhạc lúc bấm bài đầu tiên; tạm dừng, phát tiếp, tắt', () => {
    const { music, sent, spawnFn, end } = setup()
    music.pause()
    expect(spawnFn).not.toHaveBeenCalled()
    music.play('C:\\a.mp3')
    music.pause()
    expect(music.playing()).toEqual({ path: 'C:\\a.mp3', paused: true })
    music.resume()
    music.stop()
    expect(music.playing()).toBeNull()
    expect(sent).toEqual([{ do: 'play', path: 'C:\\a.mp3' }, { do: 'pause' }, { do: 'resume' }, { do: 'stop' }])
    expect(spawnFn).toHaveBeenCalledOnce()
    music.close()
    expect(end).toHaveBeenCalledOnce()
  })

  it('hết bài thì thanh nhạc ẩn; tin của bài cũ không tắt nhầm bài mới', () => {
    const { music, say } = setup()
    music.play('C:\\a.mp3')
    music.play('C:\\b.mp3')
    say({ state: 'ended', path: 'C:\\a.mp3' })
    expect(music.playing()?.path).toBe('C:\\b.mp3')
    say({ state: 'ended', path: 'C:\\b.mp3' })
    expect(music.playing()).toBeNull()
  })
})
