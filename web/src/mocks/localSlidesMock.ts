// Dữ liệu giả của kiểu "Máy này": PowerPoint đang chiếu ngay trên máy chính, máy chiếu là màn hình thứ 2.
import { DEFAULT_LOCAL_SETTINGS, DEFAULT_PROJECTOR_SETTINGS, type LocalState, type ProjectorView } from '@shared/protocol'

/** ?slide=local (đang chiếu) · ?slide=onescreen (chưa cắm máy chiếu) · ?slide=idle (chưa mở phần mềm nào): vào thẳng kiểu "Máy này". */
export type MockLocalScenario = 'local' | 'onescreen' | 'idle'

export const MOCK_LOCAL_ID = 'ppt:Máy chính'

const SCREENS: LocalState['screens'] = [
  { id: 'man-hinh-1', name: 'Màn hình máy (1920×1080)', primary: true },
  { id: 'man-hinh-2', name: 'EPSON PJ (1920×1080)', primary: false },
]

export function initialMockLocal(scenario: MockLocalScenario | null): LocalState {
  const oneScreen = scenario === 'onescreen'
  return {
    settings: { ...DEFAULT_LOCAL_SETTINGS, mode: oneScreen ? 'full' : 'off' },
    screens: oneScreen ? SCREENS.slice(0, 1) : SCREENS,
    screenId: oneScreen ? null : 'man-hinh-2',
    deviceId: scenario === 'idle' ? null : MOCK_LOCAL_ID,
    problem: oneScreen ? 'Máy này đang có 1 màn hình. Cắm máy chiếu rồi bấm phím Windows + P, chọn Extend (Mở rộng).' : null,
  }
}

/** PowerPoint trên máy chính: server chỉ đưa vào danh sách khi đang chọn "Máy này". */
export const mockLocalProjector = (slide: ProjectorView['slide']): ProjectorView => ({
  id: MOCK_LOCAL_ID,
  name: 'Máy chính',
  app: 'powerpoint',
  online: true,
  problem: null,
  settings: { ...DEFAULT_PROJECTOR_SETTINGS },
  slide,
})
