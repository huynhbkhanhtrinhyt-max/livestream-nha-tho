import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { createLiveStage } from './liveStage'
import type { OwnShow, ShowFiles } from './services/freeshow/showFiles'
import { emptySlideInfo } from './services/freeshow/freeshowSlide'
import type { Device } from './services/projectors/projectorRegistry'
import { createProjectorStore } from './services/projectors/projectorStore'

const POWERPOINT = { id: 'ppt:Máy chính', name: 'Máy chính', app: 'powerpoint', online: true, problem: null, showing: true, slideChangedAt: 0, image: null, lastSeen: 0, slide: { text: 'Chúa yêu người nên đến dương trần,', index: 2, total: 9, ctx: { app: 'powerpoint' } } } as Device
/** File có thật: nền không còn file thì bị bỏ qua (ownShow.ts). */
const BACKGROUND = fileURLToPath(import.meta.url)
const SHOW: OwnShow = { id: 's1', name: 'Chúa đến', slides: [{ info: { ...emptySlideInfo(), text: 'Đêm nay', index: 1, total: 1, showing: true }, items: [], color: null, background: { path: BACKGROUND, kind: 'video', loop: true } }] }

function setup(obs = false) {
  let ready = obs
  const store = createProjectorStore()
  store.setSource('local')
  const shows = { all: async () => [{ show: SHOW, hidden: false, used: 1 }], count: () => 0, find: async () => SHOW, peek: () => null } as ShowFiles
  const lyrics = { pushOwnShow: vi.fn(), localDevice: () => null, refreshDisplay: vi.fn(), notifyChange: vi.fn() }
  const stage = createLiveStage({ store, shows, lyrics: () => lyrics, local: () => ({ active: () => true, playing: () => 'C:\\Bai\\1.pptx', slideWindow: () => 7 }), obsReady: () => ready, getIdlePicture: () => null, lightFile: (file) => file, folderStamp: () => 'x', localUrl: 'http://127.0.0.1', openMirror: async () => {}, light: () => false, cameraWindow: () => false })
  const mode = (next: 'off' | 'window' | 'full') => {
    store.updateLocal({ mode: next })
    stage.settingsChanged()
  }
  return { stage, store, lyrics, mode, obs: (next: boolean) => ((ready = next), stage.obsChanged()) }
}

describe('kiểu "Máy này": vẽ gì khi có / chưa có OBS (Daniel chốt 29/12)', () => {
  it('chưa mở OBS thì khung Xem live vẽ ảnh slide PowerPoint; mở OBS thì để OBS quay máy chiếu', () => {
    const { stage, mode, obs, lyrics } = setup()
    mode('full')
    const display = stage.display(POWERPOINT)
    expect(display).toMatchObject({ kind: 'photo', size: 'full' })
    expect(JSON.stringify(display)).not.toContain('Bai') // không lộ đường dẫn trên máy chính
    obs(true)
    expect(lyrics.refreshDisplay).toHaveBeenCalled()
    expect(stage.display(POWERPOINT)).toBeNull()
  })

  it('link hình: đúng mã mới ra file, file chưa đưa ra thì không có', async () => {
    const { stage, mode } = setup()
    await stage.own.show('s1', 1)
    mode('full')
    const display = stage.display(null)
    if (display?.kind !== 'show' || !display.slide.background) throw new Error('phải vẽ slide có nền')
    const url = new URL(display.slide.background.url, 'http://x')
    const id = url.pathname.split('/').at(-1) ?? ''
    expect(stage.links.resolve(id, url.searchParams.get('key') ?? '')).toBe(BACKGROUND)
    expect(stage.links.resolve(id, 'sai')).toBeNull()
    expect(stage.links.resolve('0000000000000000', url.searchParams.get('key') ?? '')).toBeNull()
  })
})
