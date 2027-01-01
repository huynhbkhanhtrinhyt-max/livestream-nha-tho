// Những thứ kiểu "Máy này" (localSlides.ts) cần từ bên ngoài; test truyền bản giả (localSlides.testkit.ts).
import type { LyricsSlide, ProjectorApp, SlideStep } from '../../../shared/protocol'
import type { FreeshowSetup } from './freeshow/freeshowSetup'
import type { LocalPowerpoint, LocalPowerpointDeps } from './localPowerpoint'
import type { ObsScreen } from './obsScreen'
import type { ObsWindow } from './obsWindow'
import type { Device } from './projectors/projectorRegistry'
import type { ProjectorStore } from './projectors/projectorStore'

export interface LocalSlidesDeps {
  store: ProjectorStore
  screen: ObsScreen
  window: ObsWindow
  createReader: (events: Required<Pick<LocalPowerpointDeps, 'onSlide' | 'onClosed' | 'onTops' | 'onScreens' | 'onMonitors'>>) => LocalPowerpoint
  /** PowerPoint / FreeShow trên máy chính (lyricsService.localDevice). */
  getDevice: () => Device | null
  onSlide: (slide: LyricsSlide) => void
  onClosed: () => void
  /** Cửa sổ trình chiếu nằm trên cùng vừa đổi: tính lại thứ lên hình (lyricsService.refreshDisplay). */
  onFront: () => void
  stepFreeshow: (step: SlideStep) => Promise<void>
  /** Bài FreeShow, hoặc ảnh slide PowerPoint, do phần mềm tự chiếu (ownShow.ts). `file`: file PowerPoint đó. */
  own: { app: () => ProjectorApp; file: () => string | null; active: () => boolean; covers: () => boolean; step: (step: SlideStep) => void }
  /** Người dùng tự chiếu bằng F5 trong PowerPoint lúc phần mềm đang tự chiếu bài FreeShow: nhường máy chiếu. */
  onTakeover: () => void
  /** Phần mềm trình chiếu đang mở trên máy chính (lyricsService.localApps). */
  openApps: () => ProjectorApp[]
  /** Cửa sổ chiếu + API của FreeShow (nút [Chỉnh giúp FreeShow]). */
  freeshowSetup: Pick<FreeshowSetup, 'check' | 'isBlocked' | 'isRefused' | 'api' | 'fix'>
  /** FreeShow vừa mở trên máy chính: thấy ngay, không chờ lượt quét mỗi phút. */
  findFreeshow: () => Promise<void>
  obsReady: () => boolean
  /** Hiện / ẩn nhanh hình máy chiếu trong OBS (obsHdmi.show). */
  showPicture: (visible: (sourceName: string) => boolean) => Promise<void>
  /** Danh sách màn hình đổi: dựng lại lớp trong OBS (hdmiService.refreshObs). */
  onScreens: () => Promise<void>
}
