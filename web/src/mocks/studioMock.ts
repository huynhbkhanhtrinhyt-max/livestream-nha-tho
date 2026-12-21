// Bàn âm thanh mẫu cho Phòng phát khi chạy mock: bàn mixer (đang có tiếng), nhạc nền (đang tắt).
import type { CameraSignal, CameraView, StudioState } from '@shared/protocol'

/** Tình huống điện thoại làm camera: ?camera=lost (ngừng kết nối) | ?camera=weak (mạng yếu). */
export type MockCameraScenario = Extract<CameraSignal, 'lost' | 'weak'>

export const MOCK_CAMERA_NAME = 'Điện thoại 1'

/** Điện thoại mẫu của tình huống ?camera=…: nguồn "Điện thoại 1 (camera)" (đang ẩn) trong cảnh đang phát (sourcesMock). */
function scenarioCamera(signal: MockCameraScenario): CameraView {
  return {
    id: 'dt1',
    name: MOCK_CAMERA_NAME,
    link: 'https://192.168.1.10:8443/camera/mock-dt1',
    publishing: signal === 'weak',
    onAir: false,
    signal,
  }
}

/** OBS chưa sẵn sàng thì bàn âm thanh trống. */
export function initialMockStudio(obsReady: boolean, camera: MockCameraScenario | null = null): StudioState {
  if (!obsReady) return { audio: [], transition: null, cameras: [] }
  return {
    audio: [
      { name: 'Bàn mixer', volumeDb: -3, muted: false },
      { name: 'Nhạc nền', volumeDb: -12, muted: true },
    ],
    transition: 'fade',
    cameras: camera ? [scenarioCamera(camera)] : [],
  }
}
