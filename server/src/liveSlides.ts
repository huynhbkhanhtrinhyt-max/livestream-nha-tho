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
import { isStrongMachine } from './lib/machinePower'
import { createSlideStyle, type SlideStyleDeps } from './services/slideStyle'
import { createStillSlide } from './services/stillSlide'
import { createLiveStage, type LiveStageDeps } from './liveStage'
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
import { openObsProjector } from './services/projectors/obsMirror'
import { slideCover } from './services/projectors/slideCover'
import { createProjectorStore, EMPTY_PROJECTORS, storedProjectorsSchema } from './services/projectors/projectorStore'

const NO_PROJECTOR = 'Chưa thấy máy chiếu nên slide chỉ có ở khung Xem live. Cắm dây rồi bấm phím Windows + P, chọn Extend (Mở rộng).'

export interface LiveSlidesDeps {
  /** obsService.request (OBS chưa nối thì ném lỗi). */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  getObs: () => ObsState
  /** OBS đã có lớp "Lời bài hát" chưa (obsOverlay). */
  getInObs: () => boolean | null
  getIdlePicture: LiveStageDeps['getIdlePicture']
  lightFile: LiveStageDeps['lightFile']
  localUrl: string
  cameraWindow: LiveStageDeps['cameraWindow']
  /** Cài đặt "Kiểu chiếu PowerPoint". */
  slideStyle: SlideStyleDeps['choice']
}

export function createLiveSlides({ request, getObs, getInObs, getIdlePicture, lightFile, localUrl, cameraWindow, slideStyle }: LiveSlidesDeps) {
  const style = createSlideStyle({ choice: slideStyle, strong: isStrongMachine(), onChange: () => styleChanged() })
  const styleChanged = () => {
    void decks.prep.refresh()
    lyrics.notifyChange()
  }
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
    drawLocal: (device) => stage.display(device),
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
    own: { app: () => stage.own.app(), file: () => stage.own.file(), active: () => stage.own.active(), covers: () => stage.ownCovers(), step: (step) => stage.own.step(step) },
    onTakeover: () => stage.own.stop(),
    openApps: lyrics.localApps,
    freeshowSetup,
    findFreeshow: freeshow.findLocal,
    obsReady,
    // Cửa sổ nền lui ra sau slide rồi OBS mới lấy hình máy chiếu, không thì live loé hình nền.
    showPicture: async (visible) => {
      await stage.backdrop.settled()
      await obsHdmi.show(visible)
    },
    onScreens: () => hdmi.refreshObs(),
  })
  const hdmi = createHdmiService({
    store,
    request,
    layers: obsHdmi,
    local: {
      ...localSlides,
      sync() {
        localSlides.sync()
        if (!localSlides.active()) stage.own.stop()
      },
      getState() {
        const state = localSlides.getState()
        return { ...state, problem: stage.missingScreen() ? NO_PROJECTOR : state.problem, folderStamp: decks.prep.stamp(), showsStamp: decks.prep.showsStamp(), music: decks.freeshowFiles.music(), deckPrep: decks.prep.getState(), freeshowPrep: decks.freeshowPrep.getState(), slideStyle: style.getState() }
      },
    },
    getScenes: () => (obsReady() ? getObs().scenes : null),
    onRoute: () => lyrics.refreshDisplay(),
    onChange: () => lyrics.notifyChange(),
    onLocalSettings: () => stage.settingsChanged(),
  })
  // Bảng slide của kiểu "Máy này" (26/12) + thư mục PowerPoint, FreeShow (29/12): liveDecks.ts.
  const decks = createLiveDecks({
    local: localSlides,
    style,
    callFreeshow,
    freeshowSetup,
    slideStill: () => still.isStill(),
    own: () => stage.own,
    freeshowOpen: () => lyrics.localApps().includes('freeshow'),
    covered: () => stage.backdrop.covers(),
    onChange: () => lyrics.notifyChange(),
  })
  // Cửa sổ máy chiếu của phần mềm + bài FreeShow tự chiếu (29/12): liveStage.ts.
  const stage = createLiveStage({ store, shows: decks.shows, lyrics: () => lyrics, local: () => localSlides, obsReady, getIdlePicture, lightFile, folderStamp: () => decks.prep.stamp(), localUrl, openMirror: () => openObsProjector(request), light: style.light, cameraWindow })
  const still = createStillSlide(() => `${localSlides.playing()}|${lyrics.localDevice()?.slide?.index}`)
  lyrics.onChange(still.check)
  // Xếp cửa sổ của phần mềm trước, rồi mới hiện / ẩn hình máy chiếu trong OBS.
  lyrics.onChange(() => stage.backdrop.update())
  lyrics.onChange(localSlides.slideChanged)

  /** Slide có đang phủ kín hình live không (cửa sổ nhỏ của camera). */
  const getCover = () => {
    const { source, hdmiMode } = hdmi.route()
    const mode = source === 'network' ? store.settingsOf(store.activeId() ?? '').mode : hdmiMode
    const { settings, problem } = hdmi.getState().hdmi
    return slideCover({ source, mode, display: lyrics.currentDisplay(), hdmiReady: settings.inputName !== null && !problem, localShowing: localSlides.slideWindow() !== null })
  }

  return { getCover, freeshow, lyrics, obsHdmi, hdmi, localSlides, decks, stage, style, styleChanged }
}
