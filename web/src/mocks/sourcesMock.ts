// Dữ liệu giả: nguồn của cảnh đang phát (thẻ Xem live) và nguồn OBS chọn được làm hình HDMI. Tên giống OBS trên máy
// Daniel (đọc 21/12): Video Capture Device, Window Capture (Chrome YouTube), Image Slide Show.
import type { HdmiInput, HdmiState, ObsSource, ObsSources } from '@shared/protocol'
import { cameraSourceName, DEFAULT_HDMI_SETTINGS } from '@shared/protocol'
import { MOCK_CAMERA_NAME } from './studioMock'

/** ?camera=lost|weak|4k: nguồn của "Điện thoại 1" (đang ẩn) trong cảnh đang phát, để thấy dòng báo trên nút nguồn. */
const SCENARIO_CAMERA_SOURCE: ObsSource = { id: 31, name: cameraSourceName(MOCK_CAMERA_NAME), kind: 'browser', visible: false, rotation: 0, zoom: 100 }

export function initialMockSources(obsReady: boolean, scene: string | null, withCamera = false): ObsSources {
  if (!obsReady || !scene) return { scene: null, items: [] }
  const items: ObsSource[] = [
    { id: 10, name: 'Image Slide Show', kind: 'image', visible: false, rotation: 0, zoom: 100 },
    { id: 9, name: 'Window Capture', kind: 'window', visible: false, rotation: 0, zoom: 100 },
    { id: 5, name: 'Video Capture Device', kind: 'camera', visible: true, rotation: 0, zoom: 100 },
  ]
  return { scene, items: withCamera ? [SCENARIO_CAMERA_SOURCE, ...items] : items }
}

export const MOCK_HDMI_INPUTS: HdmiInput[] = [
  { name: 'Video Capture Device', kind: 'dshow_input' },
  { name: 'Video Capture Device 2', kind: 'dshow_input' },
  { name: 'Window Capture', kind: 'window_capture' },
  { name: 'Image Slide Show', kind: 'slideshow_v2' },
]

export const initialMockHdmi = (obsReady: boolean): HdmiState => ({
  settings: { ...DEFAULT_HDMI_SETTINGS },
  inputs: obsReady ? MOCK_HDMI_INPUTS : [],
  problem: null,
})
