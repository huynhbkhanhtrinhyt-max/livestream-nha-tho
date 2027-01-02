import { expect, it } from 'vitest'
import { createLiveStage } from './liveStage'
import { createProjectorStore } from './services/projectors/projectorStore'

const board = { id: 'b', title: 'Ban Chấp sự', finished: false, ballots: null, total: 0, rows: [] }
const info = { text: 'Ban Chấp sự', index: 1, total: 1, showName: 'Ban Chấp sự', category: null, group: null, isFirst: true, hasBackground: false, temp: false, mainLine: null, showing: true }

function boot(obsReady: boolean) {
  const store = createProjectorStore()
  const stage = createLiveStage({
    store,
    shows: { all: async () => [], count: () => 0, find: async () => null, peek: () => null },
    lyrics: () => ({ pushOwnShow: () => {}, localDevice: () => null, refreshDisplay: () => {}, notifyChange: () => {} }),
    local: () => ({ active: () => true, playing: () => null, slideWindow: () => null }),
    obsReady: () => obsReady,
    getIdlePicture: () => null,
    lightFile: (file) => file,
    folderStamp: () => '',
    localUrl: 'http://127.0.0.1',
    openMirror: async () => {},
    light: () => false,
    cameraWindow: () => false,
  })
  return { store, stage }
}

it.each([true, false])('bảng bầu cử luôn lên live kể cả khi đang để Tắt / Lời tự động; không đổi cách hiện đã chọn (OBS mở: %s)', (obsReady) => {
  const { store, stage } = boot(obsReady)
  stage.own.play({ id: 'bau-cu', name: 'x', slides: [{ info, items: [], color: null, background: null, vote: board }] }, 1)
  for (const mode of ['off', 'lyrics', 'full'] as const) {
    store.updateLocal({ mode })
    expect(stage.display(null)).toMatchObject({ kind: 'show', size: 'full', slide: { vote: board } })
    expect(store.local().mode).toBe(mode)
  }
  store.updateLocal({ mode: 'window' })
  expect(stage.display(null)).toMatchObject({ kind: 'show', size: 'window' })
  store.updateLocal({ mode: 'off' })
  stage.own.stop()
  expect(stage.display(null)).toBeNull()
})
