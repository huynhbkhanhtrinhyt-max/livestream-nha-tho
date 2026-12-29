// Dữ liệu giả của kiểu "Máy này": PowerPoint đang chiếu ngay trên máy chính, máy chiếu là màn hình thứ 2.
import { MOCK_PPT_FILE } from './deckMock'
import { DEFAULT_LOCAL_SETTINGS, DEFAULT_PROJECTOR_SETTINGS, type LocalState, type ProjectorView } from '@shared/protocol'

/**
 * Vào thẳng kiểu "Máy này": ?slide=local (đang chiếu) · onescreen (máy 1 màn hình, slide vẫn lên live) · freeshow (1 màn hình, FreeShow không
 * chịu chiếu và chưa bật API: khung có nút [Chỉnh giúp FreeShow], bấm xong là có bảng slide) · both (mở cả PowerPoint và FreeShow, FreeShow đang chiếu) · idle (chưa mở phần mềm nào).
 */
export const MOCK_LOCAL_SCENARIOS = ['local', 'onescreen', 'freeshow', 'both', 'idle'] as const
export type MockLocalScenario = (typeof MOCK_LOCAL_SCENARIOS)[number]

export const MOCK_LOCAL_ID = 'ppt:Máy chính'
export const MOCK_LOCAL_FREESHOW_ID = 'freeshow:127.0.0.1'

const SCREENS: LocalState['screens'] = [
  { id: 'man-hinh-1', name: 'Màn hình máy (1920×1080)', primary: true },
  { id: 'man-hinh-2', name: 'EPSON PJ (1920×1080)', primary: false },
]

export function initialMockLocal(scenario: MockLocalScenario | null): LocalState {
  const freeshow = scenario === 'freeshow'
  const oneScreen = scenario === 'onescreen' || freeshow
  const onFreeshow = freeshow || scenario === 'both'
  return {
    settings: { ...DEFAULT_LOCAL_SETTINGS, mode: oneScreen || onFreeshow ? 'full' : 'off' },
    screens: oneScreen ? SCREENS.slice(0, 1) : SCREENS,
    screenId: oneScreen ? null : 'man-hinh-2',
    deviceId: scenario === 'idle' ? null : onFreeshow ? MOCK_LOCAL_FREESHOW_ID : MOCK_LOCAL_ID,
    openApps: scenario === 'both' ? ['powerpoint', 'freeshow'] : scenario === 'idle' ? [] : [freeshow ? 'freeshow' : 'powerpoint'],
    front: scenario === 'idle' || freeshow ? null : onFreeshow ? 'freeshow' : 'powerpoint',
    problem: null,
    freeshowFix: freeshow,
    freeshowApi: freeshow ? 'off' : 'on',
    offScreen: false,
    backdrop: 'off',
    playing: scenario === 'idle' || onFreeshow ? null : MOCK_PPT_FILE,
    folderStamp: '1',
    music: null,
  }
}

/** Phần mềm trình chiếu trên máy chính (PowerPoint: server chỉ đưa vào danh sách khi đang chọn "Máy này"). */
export const mockLocalProjector = (slide: ProjectorView['slide'], app: ProjectorView['app'] = 'powerpoint'): ProjectorView => ({
  id: app === 'freeshow' ? MOCK_LOCAL_FREESHOW_ID : MOCK_LOCAL_ID,
  name: 'Máy chính',
  app,
  online: true,
  problem: null,
  settings: { ...DEFAULT_PROJECTOR_SETTINGS },
  slide,
})
