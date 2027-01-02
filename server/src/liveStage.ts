// Máy chiếu của kiểu "Máy này" (tách khỏi liveSlides.ts cho gọn, 29/12): bài FreeShow phần mềm tự chiếu, thứ cần vẽ ở lớp trong OBS / khung Xem live, và cửa
// sổ máy chiếu của phần mềm. Quy tắc nằm ở projectors/localPicture.ts, ở đây chỉ gom số liệu.
import type { OverlayDisplay } from '../../shared/protocol'
import { shortHash } from './lib/folderFiles'
import { createOwnCover } from './services/freeshow/ownCover'
import { createOwnShow } from './services/freeshow/ownShow'
import type { OwnSlide, ShowFiles } from './services/freeshow/showFiles'
import type { LocalSlides } from './services/localSlides'
import type { LyricsService } from './services/lyricsService'
import { createBackdropFeed, type BackdropFeedDeps } from './services/projectors/backdropFeed'
import { localDisplay, plainSlide, planStage, type LocalPictureDeps } from './services/projectors/localPicture'
import { createProjectorBackdrop } from './services/projectors/projectorBackdrop'
import type { Device } from './services/projectors/projectorRegistry'
import type { ProjectorStore } from './services/projectors/projectorStore'
import { createSlideLinks } from './services/projectors/slideLinks'

export interface LiveStageDeps {
  store: ProjectorStore
  shows: ShowFiles
  /** Hai service này tạo sau, chỉ gọi lúc chạy. */
  lyrics: () => Pick<LyricsService, 'pushOwnShow' | 'localDevice' | 'refreshDisplay' | 'notifyChange'>
  local: () => Pick<LocalSlides, 'active' | 'playing' | 'slideWindow'>
  obsReady: () => boolean
  /** Ảnh / video đang chọn ở thẻ Xem live (mediaService.idle). */
  getIdlePicture: BackdropFeedDeps['picture']
  /** Video nền trong bài hát nặng quá thì đưa bản nhẹ (đang làm thì vẫn đưa file gốc). */
  lightFile: (file: string) => string
  /** Đổi khi file PowerPoint vừa được sửa. */
  folderStamp: () => string
  /** Địa chỉ phần mềm trên chính máy này, vd http://127.0.0.1 */
  localUrl: string
  /** Bảo OBS mở cửa sổ chiếu cho gương máy chiếu (obsMirror.ts). */
  openMirror: () => Promise<void>
  /** Đang chiếu PowerPoint bằng ảnh: cửa sổ máy chiếu phải mở sẵn. */
  light: () => boolean
  /** Cửa sổ nhỏ của camera đang hiện trên hình live (cameraWindow.isShowing). */
  cameraWindow: () => boolean
}

export function createLiveStage({ store, shows, lyrics, local, obsReady, getIdlePicture, lightFile, folderStamp, localUrl, openMirror, light, cameraWindow }: LiveStageDeps) {
  const links = createSlideLinks()
  const own = createOwnShow({ shows, onSlide: (info, app) => lyrics().pushOwnShow(info, app) })
  const cover = createOwnCover({ run: own.run, onChange: () => lyrics().notifyChange() })
  /**
   * Máy chiếu đang theo quy tắc "chưa mở OBS". OBS mất giữa buổi thì KHÔNG đổi ngay: máy chiếu trong phòng đang có slide gốc mà tự thu nhỏ lại hay mất slide là
   * hỏng buổi lễ. Người vận hành bấm lại 1 nút cách hiện thì mới tính lại.
   */
  let alone = !obsReady()

  const draw = (slide: OwnSlide, key: string) => {
    const { background } = slide
    return { slide: links.show(background?.kind === 'video' ? { ...slide, background: { ...background, path: lightFile(background.path) } } : slide), key }
  }

  /** Slide FreeShow (đang mở) đang chiếu, lấy từ file bài hát; không thấy file thì vẽ chữ. */
  function copyOf(device: Device | null): LocalPictureDeps['copy'] {
    const slide = device?.app === 'freeshow' ? device.slide : null
    if (!slide?.index) return null
    const found = shows.peek(slide.ctx.showName ?? '', slide.total ?? 0)?.slides[slide.index - 1]
    const key = `${slide.ctx.showName}|${slide.index}`
    return found ? draw(found, key) : slide.text.trim() ? { slide: plainSlide(slide.text), key } : null
  }

  function situation(device: Device | null, withoutObs: boolean): LocalPictureDeps {
    const current = own.current()
    const [file, index] = [local().playing(), device?.slide?.index]
    const settings = store.local()
    // Bảng bầu cử lúc nào cũng lên cả máy chiếu lẫn live (Daniel chốt 2/1/2027); dừng chiếu thì cách hiện về như cũ.
    const forced = current?.vote !== undefined && settings.mode !== 'window'
    return {
      settings: forced ? { ...settings, mode: 'full' } : settings,
      alone: withoutObs,
      device,
      own: current && draw(current, own.key()),
      photo: file && index ? links.photo(file, index, shortHash(folderStamp())) : null,
      copy: current ? null : copyOf(device),
      now: Date.now(),
    }
  }

  const feed = createBackdropFeed({ picture: getIdlePicture, onChange: () => lyrics().notifyChange(), onReady: cover.ready })
  const canMirror = (): boolean => obsReady() && !backdrop.mirror.failed()
  /**
   * Có bài hát FreeShow thì mở sẵn cửa sổ Edge: nó mất vài giây mới lên, lúc bấm chiếu phải có ngay. Toàn màn hình mà chỉ cần gương cho cửa sổ nhỏ của camera
   * thì đừng mở: Edge vừa lên là đè slide một nhịp, live chớp tối (gặp 30/12).
   */
  const needsPage = () => alone || ['lyrics', 'window'].includes(store.local().mode) || own.active() || shows.count() > 0 || light()
  const backdrop = createProjectorBackdrop({
    enabled: () => local().active() && (needsPage() || store.local().mode === 'full'),
    needsPage,
    drawing: cover.drawing,
    plan: () => planStage({ ...situation(lyrics().localDevice(), alone), hasPicture: feed.hasPicture(), slideShown: local().slideWindow() !== null, canMirror: canMirror(), cameraWindow: cameraWindow() }),
    screenId: () => store.local().screenId,
    slideWindow: () => local().slideWindow(),
    feed,
    pageUrl: `${localUrl}${feed.pagePath}`,
    onChange: () => lyrics().notifyChange(),
    openMirror,
  })

  return {
    own,
    /** Bài hát tự chiếu đã phủ kín hình live chưa. */
    ownCovers: cover.covered,
    links,
    feed,
    backdrop,
    /** lyricsService: lớp trong OBS (hoặc khung Xem live khi chưa mở OBS) vẽ gì. */
    display: (device: Device | null): OverlayDisplay | null => localDisplay(situation(device, !obsReady())),
    /** Người vận hành vừa đổi cách hiện. */
    settingsChanged(): void {
      alone = !obsReady()
      backdrop.mirror.reset()
    },
    /** OBS vừa nối / mất. */
    obsChanged(): void {
      if (obsReady()) alone = false
      backdrop.mirror.reset()
      lyrics().refreshDisplay()
    },
    /** Tự chiếu mà chưa cắm máy chiếu, cũng chưa mở OBS: chỉ có khung Xem live thấy. */
    missingScreen: (): boolean => alone && own.active() && backdrop.getState() === 'no-screen',
  }
}

export type LiveStage = ReturnType<typeof createLiveStage>
