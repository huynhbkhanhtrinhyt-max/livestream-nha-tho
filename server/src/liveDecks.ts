// Bảng slide của kiểu "Máy này" (tách khỏi liveSlides.ts cho gọn, 29/12): thư mục PowerPoint, thư mục của FreeShow (bài hát, ảnh / video nền, âm thanh), chụp
// sẵn ảnh slide lúc rảnh.
import path from 'node:path'
import { DATA_DIR } from './config'
import { readJsonFile, writeJsonFile } from './lib/jsonFile'
import { documentsDir, openFolder, pickFolder } from './lib/pickFolder'
import { createDeckPrep } from './services/deckPrep'
import type { FreeshowCall } from './services/freeshow/freeshowApi'
import { createFreeshowDeck } from './services/freeshow/freeshowDeck'
import { createFreeshowFiles } from './services/freeshow/freeshowFiles'
import { createFreeshowFolders } from './services/freeshow/freeshowFolders'
import type { FreeshowSetup } from './services/freeshow/freeshowSetup'
import type { LocalSlides } from './services/localSlides'
import { createPowerpointDeck } from './services/powerpointDeck'
import { createSlideCache } from './services/slideCache'
import { createSlideDeck } from './services/slideDeck'
import { createSlideFolders, storedFoldersSchema } from './services/slideFolders'

const FOLDERS_FILE = path.join(DATA_DIR, 'slide-folders.json')

export interface LiveDecksDeps {
  local: Pick<LocalSlides, 'active' | 'front' | 'askPowerpoint' | 'playing' | 'freeshowBlocked' | 'getState'>
  callFreeshow: FreeshowCall
  freeshowSetup: Pick<FreeshowSetup, 'setRefused' | 'whileClosed'>
  isStreaming: () => boolean
  /** Danh sách file, thư mục hoặc nhạc đang phát vừa đổi. */
  onChange: () => void
}

export function createLiveDecks({ local, callFreeshow, freeshowSetup, isStreaming, onChange }: LiveDecksDeps) {
  const folders = createSlideFolders({
    initial: readJsonFile(FOLDERS_FILE, storedFoldersSchema, { powerpoint: null, backgrounds: null, audio: null }),
    save: (data) => writeJsonFile(FOLDERS_FILE, data),
    documentsDir,
    freeshow: createFreeshowFolders({ appDir: path.join(process.env.APPDATA ?? '', 'freeshow'), whileClosed: freeshowSetup.whileClosed }),
    pick: pickFolder,
    open: openFolder,
    onChange: () => {
      void prep.refresh()
      onChange()
    },
  })
  const files = async () => (await folders.files('powerpoint')).files
  const cache = createSlideCache(path.join(DATA_DIR, 'anh-slide'))
  const powerpoint = createPowerpointDeck({ ask: local.askPowerpoint, files, cache, playing: local.playing })
  const prep = createDeckPrep({ active: local.active, busy: () => Boolean(local.front()) || isStreaming(), files, deck: powerpoint, sweep: cache.sweep, onChange })
  const freeshowFiles = createFreeshowFiles({ call: callFreeshow, files: folders.files, cacheDir: path.join(DATA_DIR, 'anh-freeshow'), onChange })
  const slideDeck = createSlideDeck({
    freeshow: createFreeshowDeck(callFreeshow),
    powerpoint,
    freeshowFiles,
    active: local.active,
    front: local.front,
    freeshowBlocked: local.freeshowBlocked,
    async moveFreeshowAside() {
      const { screenId } = local.getState()
      if (screenId) await local.askPowerpoint({ do: 'aside', id: screenId, stamp: '', index: 0 }).catch(() => {}) // không dời được thì cứ chiếu, có câu báo sau
    },
    freeshowRefused: freeshowSetup.setRefused,
  })
  return { folders, prep, freeshowFiles, slideDeck }
}
