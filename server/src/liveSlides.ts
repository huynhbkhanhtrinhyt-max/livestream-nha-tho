// Phần trình chiếu của server (tách khỏi liveServices.ts cho gọn, 25/12): máy PowerPoint / FreeShow trong mạng, slide qua dây HDMI,
// và kiểu "Máy này" (chiếu ngay trên máy chính). Các service gọi nhau qua hàm nên thứ tự khai báo không quan trọng.
import os from 'node:os'
import path from 'node:path'
import type { ObsState } from '../../shared/protocol'
import { DATA_DIR, PROJECTORS_FILE } from './config'
import { freeshowApp } from './lib/freeshowApp'
import { readJsonFile, writeJsonFile } from './lib/jsonFile'
import { localIpv4s } from './lib/lanAddress'
import { createLiveDecks } from './liveDecks'
import { isPortOpen } from './lib/portOpen'
import { createFreeshowSetup } from './services/freeshow/freeshowSetup'
import { arpNeighbors } from './services/freeshow/freeshowScanner'
import { createFreeshowService } from './services/freeshow/freeshowService'
import { createFreeshowCall, FREESHOW_API_PORT } from './services/freeshow/freeshowApi'
import { createFreeshowStep } from './services/freeshow/freeshowStep'
import { createHdmiService } from './services/hdmiService'
import { createLocalPowerpoint } from './services/localPowerpoint'
import { createLocalSlides } from './services/localSlides'
import { createLyricsService } from './services/lyricsService'
import { createObsHdmi } from './services/obsHdmi'
import { createObsScreen } from './services/obsScreen'
import { createObsWindow } from './services/obsWindow'
import { createBackdropFeed, type BackdropFeedDeps } from './services/projectors/backdropFeed'
import { createProjectorBackdrop } from './services/projectors/projectorBackdrop'
import { createProjectorStore, EMPTY_PROJECTORS, storedProjectorsSchema } from './services/projectors/projectorStore'

export interface LiveSlidesDeps {
  /** obsService.request (OBS chưa nối thì ném lỗi). */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  getObs: () => ObsState
  /** OBS đã có lớp "Lời bài hát" chưa (obsOverlay). */
  getInObs: () => boolean | null
  /** Ảnh / video máy chiếu hiện khi tắt slide (mediaService.idle). */
  getIdlePicture: BackdropFeedDeps['picture']
  /** Địa chỉ phần mềm trên chính máy này, vd http://127.0.0.1 */
  localUrl: string
}

export function createLiveSlides({ request, getObs, getInObs, getIdlePicture, localUrl }: LiveSlidesDeps) {
  const obsReady = () => getObs().status === 'ready'
  // Thiết bị trình chiếu: PowerPoint gửi qua REST, FreeShow tự tìm trong wifi (cổng Stage 5511).
  const store = createProjectorStore({
    initial: readJsonFile(PROJECTORS_FILE, storedProjectorsSchema, EMPTY_PROJECTORS),
    save: (data) => writeJsonFile(PROJECTORS_FILE, data),
  })
  const freeshow = createFreeshowService({
    getLocalIps: () => localIpv4s(os.networkInterfaces()),
    getNeighbors: arpNeighbors,
    onHost: (host, name, status) => lyrics.freeshowHost(host, name, status),
    onSlide: (host, info) => lyrics.freeshowSlide(host, info),
    onFrame: (host, jpeg) => lyrics.freeshowFrame(host, jpeg),
  })
  const lyrics = createLyricsService({
    store,
    getInObs,
    isScanning: freeshow.isScanning,
    setFrames: freeshow.setFrames,
    getRoute: () => hdmi.route(),
    getHdmi: () => hdmi.getState(),
    getLocalFront: () => localSlides.front(),
  })
  const callFreeshow = createFreeshowCall()
  const freeshowSetup = createFreeshowSetup({
    file: path.join(process.env.APPDATA ?? '', 'freeshow', 'settings.json'),
    backupDir: path.join(DATA_DIR, 'sao-luu-freeshow'),
    app: freeshowApp,
    apiOpen: () => isPortOpen(FREESHOW_API_PORT),
  })
  // Nhận slide qua HDMI (21/12) hoặc từ chính máy này (25/12): cùng 1 lớp hình trong OBS.
  const obsHdmi = createObsHdmi({ request, onRemoved: () => void hdmi.refreshObs() })
  const localSlides = createLocalSlides({
    store,
    screen: createObsScreen(request),
    window: createObsWindow(request),
    createReader: createLocalPowerpoint,
    getDevice: lyrics.localDevice,
    onSlide: lyrics.pushLocalSlide,
    onClosed: lyrics.closeLocal,
    onFront: lyrics.refreshDisplay,
    stepFreeshow: createFreeshowStep(callFreeshow),
    openApps: lyrics.localApps,
    freeshowSetup,
    findFreeshow: freeshow.findLocal,
    obsReady,
    // Cửa sổ nền lui ra sau slide rồi OBS mới lấy hình máy chiếu, không thì live loé hình nền.
    showPicture: async (visible) => {
      await backdrop.settled()
      await obsHdmi.show(visible)
    },
    onScreens: () => hdmi.refreshObs(),
  })
  const hdmi = createHdmiService({
    store,
    request,
    layers: obsHdmi,
    local: { ...localSlides, getState: () => ({ ...localSlides.getState(), backdrop: backdrop.getState(), folderStamp: decks.prep.stamp(), music: decks.freeshowFiles.music() }) },
    getScenes: () => (obsReady() ? getObs().scenes : null),
    onRoute: () => lyrics.refreshDisplay(),
    onChange: () => lyrics.notifyChange(),
  })
  // Tắt slide thì máy chiếu hiện ảnh / video (29/12).
  const backdropFeed = createBackdropFeed({ picture: getIdlePicture, onChange: () => lyrics.notifyChange() })
  const backdrop = createProjectorBackdrop({
    enabled: () => localSlides.active() && store.local().idle === 'media',
    screenId: () => store.local().screenId,
    slideWindow: localSlides.slideWindow,
    feed: backdropFeed,
    pageUrl: `${localUrl}${backdropFeed.pagePath}`,
    onChange: () => lyrics.notifyChange(),
  })
  // Xếp cửa sổ nền trước, rồi mới hiện / ẩn hình máy chiếu trong OBS.
  lyrics.onChange(() => backdrop.update())
  lyrics.onChange(localSlides.slideChanged)

  // Bảng slide của kiểu "Máy này" (26/12) + thư mục PowerPoint, FreeShow (29/12): liveDecks.ts.
  const decks = createLiveDecks({ local: localSlides, callFreeshow, freeshowSetup, isStreaming: () => getObs().streaming, onChange: () => lyrics.notifyChange() })

  return { freeshow, lyrics, obsHdmi, hdmi, localSlides, decks, backdrop, backdropFeed }
}
