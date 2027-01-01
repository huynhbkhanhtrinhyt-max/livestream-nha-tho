// Bảng slide của kiểu "Máy này" (tách khỏi liveSlides.ts cho gọn, 29/12): thư mục PowerPoint, thư mục của FreeShow (bài hát, ảnh / video nền, âm thanh), chụp
// sẵn ảnh slide lúc rảnh.
import path from 'node:path'
import { z } from 'zod'
import { DATA_DIR } from './config'
import { readJsonFile, writeJsonFile } from './lib/jsonFile'
import { documentsDir, openFolder, pickFolder } from './lib/pickFolder'
import { ServiceError } from './lib/serviceError'
import { createDeckPrep } from './services/deckPrep'
import type { FreeshowCall } from './services/freeshow/freeshowApi'
import { createFreeshowDeck } from './services/freeshow/freeshowDeck'
import { createFreeshowFiles } from './services/freeshow/freeshowFiles'
import { createFreeshowFolders } from './services/freeshow/freeshowFolders'
import { createAppPlayer, createOwnPlayer } from './services/freeshow/freeshowPlayer'
import { createFreeshowPrep } from './services/freeshow/freeshowPrep'
import type { FreeshowSetup } from './services/freeshow/freeshowSetup'
import { createOwnMusic } from './services/freeshow/ownMusic'
import type { OwnShowService } from './services/freeshow/ownShow'
import { createShowFiles } from './services/freeshow/showFiles'
import type { LocalSlides } from './services/localSlides'
import { createLightDeck } from './services/lightDeck'
import { createPowerpointDeck } from './services/powerpointDeck'
import { createSlideCache } from './services/slideCache'
import { createSlideDeck } from './services/slideDeck'
import { createSlideKinds } from './services/slideKinds'
import type { SlideStyleService } from './services/slideStyle'
import { createSlideFolders, storedFoldersSchema } from './services/slideFolders'

const raisedSchema = z.object({ raised: z.boolean().default(false) })
const GAME = 'Đây là game. Nên mở bằng PowerPoint để chơi được, đủ hiệu ứng và âm thanh.'
const EFFECTS = 'File này có nhạc, video hoặc hiệu ứng bấm chuột. Nên mở bằng PowerPoint để chiếu đủ.'
const FOLDERS_FILE = path.join(DATA_DIR, 'slide-folders.json')

export interface LiveDecksDeps {
  local: Pick<LocalSlides, 'active' | 'front' | 'appFront' | 'askPowerpoint' | 'playing' | 'freeshowBlocked' | 'getState' | 'oneScreen'>
  /** Chiếu bằng PowerPoint thật hay bằng ảnh (slideStyle.ts). */
  style: Pick<SlideStyleService, 'light'>
  callFreeshow: FreeshowCall
  freeshowSetup: Pick<FreeshowSetup, 'setRefused' | 'whileClosed'>
  /** Slide PowerPoint trên máy chiếu đã đứng yên vài giây (stillSlide.ts). */
  slideStill: () => boolean
  /** Bài FreeShow phần mềm tự chiếu (liveStage.ts). */
  own: () => OwnShowService
  freeshowOpen: () => boolean
  /** Cửa sổ máy chiếu của phần mềm đang nằm trên cùng. */
  covered: () => boolean
  /** Danh sách file, thư mục hoặc nhạc đang phát vừa đổi. */
  onChange: () => void
}

export function createLiveDecks({ local, style, callFreeshow, freeshowSetup, slideStill, own, freeshowOpen, covered, onChange }: LiveDecksDeps) {
  const folders = createSlideFolders({
    initial: readJsonFile(FOLDERS_FILE, storedFoldersSchema, { powerpoint: null, backgrounds: null, audio: null }),
    save: (data) => writeJsonFile(FOLDERS_FILE, data),
    documentsDir,
    freeshow: createFreeshowFolders({ appDir: path.join(process.env.APPDATA ?? '', 'freeshow'), whileClosed: freeshowSetup.whileClosed }),
    pick: pickFolder,
    open: openFolder,
    onChange: () => {
      void prep.refresh()
      void freeshowPrep.refresh()
      onChange()
    },
  })
  const files = async () => (await folders.files('powerpoint')).files
  const cache = createSlideCache(path.join(DATA_DIR, 'anh-slide'))
  const kinds = createSlideKinds()
  const powerpoint = createPowerpointDeck({ ask: local.askPowerpoint, files, cache, playing: local.playing, kindOf: kinds.of })
  const lightDeck = createLightDeck({ ask: local.askPowerpoint, cache, total: powerpoint.total })
  async function asPictures(showId: string, agreed: boolean) {
    if (!style.light()) return null
    const file = await powerpoint.find(showId)
    const kind = agreed ? null : await kinds.of(file)
    if (kind) throw new ServiceError('conflict', kind === 'game' ? GAME : EFFECTS)
    return lightDeck.open(file)
  }
  const showList = async () => (await folders.files('shows')).files
  const shows = createShowFiles(showList)
  /** Mở sẵn bài khác lúc này thì người xem thấy khựng. Đang phát sóng mà máy chiếu trống thì vẫn làm: để dở là đổi bài khựng cả buổi (30/12). */
  function prepBusy(): boolean {
    if (powerpoint.showing()) return true
    // Chiếu nhẹ: PowerPoint không dính gì tới hình đang chiếu, trừ khi người dùng tự bấm F5 trong đó.
    if (style.light()) return local.appFront() === 'powerpoint'
    // Phần mềm tự chiếu trên máy 1 màn hình: không có cửa sổ máy chiếu nào để che, mà chụp ảnh thì cũng không dính gì tới hình đang chiếu.
    if (own().active()) return local.oneScreen() ? local.appFront() === 'powerpoint' : !covered()
    const front = local.front()
    // Máy 1 màn hình không mở sẵn được bài nào: chỉ còn chụp ảnh nhỏ, để lúc không chiếu hãy làm, kẻo chuyển slide bị khựng (Daniel gặp 31/12).
    return front === 'powerpoint' ? local.oneScreen() || !slideStill() : front === 'freeshow'
  }
  const prep = createDeckPrep({
    active: local.active,
    light: style.light,
    oneScreen: local.oneScreen,
    preparePages: async (file, busy, onStep) => ((await kinds.of(file)) ? null : lightDeck.prepare(file, busy, onStep)),
    release: () => powerpoint.quit().catch(() => {}),
    busy: prepBusy,
    files,
    deck: powerpoint,
    covered,
    shows: showList,
    sweep: cache.sweep,
    onChange: () => {
      void own().refresh()
      onChange()
    },
    onProgress: onChange,
  })
  const music = createOwnMusic()
  const [byApp, byUs] = [createAppPlayer(callFreeshow), createOwnPlayer({ media: () => own().media(), playMedia: (file) => own().playMedia(file), clearMedia: () => own().clearMedia() }, music)]
  const freeshowFiles = createFreeshowFiles({ player: () => (freeshowOpen() ? byApp : byUs), files: folders.files, cacheDir: path.join(DATA_DIR, 'anh-freeshow'), onChange })
  const freeshowPrep = createFreeshowPrep({
    active: local.active,
    files: async (kind) => (await folders.files(kind)).files,
    prepare: freeshowFiles.prepare,
    readShows: shows.all,
    onProgress: onChange,
  })
  const slideDeck = createSlideDeck({
    freeshow: createFreeshowDeck(callFreeshow),
    powerpoint,
    freeshowFiles,
    asPictures,
    own: { app: () => own().app(), play: (show, index) => own().play(show, index), active: () => own().active(), load: (id) => own().load(id), show: (id, index) => own().show(id, index), stop: () => own().stop() },
    freeshowOpen,
    active: local.active,
    front: local.appFront,
    freeshowBlocked: local.freeshowBlocked,
    async moveFreeshowAside() {
      const { screenId } = local.getState()
      if (screenId) await local.askPowerpoint({ do: 'aside', id: screenId, stamp: '', index: 0 }).catch(() => {}) // không dời được thì cứ chiếu, có câu báo sau
    },
    async behindCover(task) {
      const ask = (what: 'cover' | 'uncover') => local.askPowerpoint({ do: what, id: '', stamp: '', index: 0 }).catch(() => {}) // không che được thì cứ đổi
      await ask('cover')
      try {
        await task()
      } finally {
        await ask('uncover')
      }
    },
    raiseFreeshow: async () => raisedSchema.parse(await local.askPowerpoint({ do: 'raise', id: '', stamp: '', index: 0 }).catch(() => ({}))).raised,
    freeshowRefused: freeshowSetup.setRefused,
  })
  return {
    /** Bắt đầu chuẩn bị ngầm: PowerPoint + FreeShow. */
    start(): void {
      prep.start()
      freeshowPrep.start()
    },
    folders,
    prep,
    freeshowPrep,
    freeshowFiles,
    slideDeck,
    shows,
    photo: powerpoint.photo,
    /** POST /api/lyrics/deck/open: người dùng tự chiếu game bằng PowerPoint (F5). Chỉ mở file có trong danh sách. */
    openFile: async (showId: string): Promise<void> => openFolder((await powerpoint.find(showId)).path),
    /** Người dùng tắt hệ thống live. */
    async quit(): Promise<void> {
      music.close()
      await slideDeck.quit()
    },
    stop(): void {
      prep.stop()
      freeshowPrep.stop()
      freeshowFiles.stop()
      music.close()
    },
  }
}
