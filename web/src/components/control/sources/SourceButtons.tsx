import { AppWindow, Camera, Clapperboard, Globe, Image, Layers, Monitor, Square, type LucideIcon } from 'lucide-react'
import { CAMERA_QUALITY_NAME, cameraSourceName, type CameraView, type MediaView, type ObsSource, type ObsSourceKind, type ObsSources, type ObsStatus, type StudioAudio } from '@shared/protocol'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { shortName } from '../media/mediaText'
import { HEADING } from './compact'
import { SourceTile } from './SourceTile'

const KIND_ICON: Record<ObsSourceKind, LucideIcon> = {
  camera: Camera,
  window: AppWindow,
  screen: Monitor,
  browser: Globe,
  image: Image,
  media: Clapperboard,
  scene: Layers,
  other: Square,
}

interface Props {
  status: ObsStatus
  sources: ObsSources
  /** Nguồn đang chiếu chỉ hiện ở cửa sổ nhỏ trên slide (30/12). */
  small?: boolean
  /** Điện thoại làm camera: nút nguồn của điện thoại hiện mức đang gửi, "Mạng yếu", "Ngừng kết nối"… */
  cameras?: CameraView[]
  /** Ảnh / video đã thêm: nút nguồn của nó có thêm hàng điều khiển. */
  media?: MediaView[]
  /** Bàn âm thanh: video và điện thoại có thêm nút loa trên hàng của nó (29/12). */
  audio?: StudioAudio[]
}

/**
 * Nguồn trong cảnh đang phát, như bảng Sources của OBS (Daniel chốt 21/12): bấm 1 nguồn = chỉ chiếu nguồn đó, các
 * nguồn khác trong cảnh ẩn đi. Lớp tự động (Lời bài hát, hình HDMI) không nằm ở đây. OBS chưa sẵn sàng thì ẩn (nút
 * chọn cảnh ngay trên đã báo). Có ở thẻ Xem live và tab Phát sóng (điện thoại): điện thoại làm camera và Chrome cho live
 * được tự thêm vào đây (đang ẩn). Mỗi nguồn 1 hàng, có nút xoay hình (Daniel chốt 24/12) và zoom gần / xa (25/12).
 */
export function SourceButtons({ status, sources, small = false, cameras = [], media = [], audio = [] }: Props) {
  const { busy, run } = useRunAction()
  if (status !== 'ready' || !sources.scene) return null
  /** Có hàng có nút ✕ thì các hàng khác chừa chỗ, cho cột nút thẳng nhau. */
  const someRemovable = sources.items.some((item) => item.usb?.added || media.some(({ name }) => name === item.name))
  const visibleCount = sources.items.filter((item) => item.visible).length
  const power = (item: ObsSource, on: boolean) => void run('power', () => controlService.setCameraPower(item.id, on), `${on ? 'Đã bật' : 'Đã tắt'} camera "${shortName(item.name)}"`)

  return (
    <section className="space-y-2 desk:space-y-1.5">
      <h3 className={HEADING}>
        Nguồn trong cảnh
        <span className="hidden font-normal text-muted-foreground sm:inline"> · bấm tên để chỉ chiếu nguồn đó</span>
      </h3>
      {sources.items.length === 0 && (
        <p className="text-sm text-muted-foreground">Cảnh "{sources.scene}" chưa có nguồn hình nào. Thêm bằng các nút bên dưới, hoặc trong OBS.</p>
      )}
      {sources.items.map((item) => {
        const camera = cameras.find(({ name }) => cameraSourceName(name) === item.name)
        const added = media.find(({ name }) => name === item.name)
        const onlyOne = item.visible && visibleCount === 1
        return (
          <SourceTile
            key={item.id}
            source={item}
            small={small}
            icon={KIND_ICON[item.kind]}
            camera={camera}
            media={added}
            sound={camera || added?.kind === 'video' ? audio.find(({ name }) => name === item.name) : undefined}
            removeSpace={someRemovable}
            disabled={busy !== null}
            onShow={() => {
              if (item.usb?.off && item.visible) power(item, true)
              else if (!onlyOne) void run('source', () => controlService.showSource(item.id), `Đang chiếu: ${item.name}`)
            }}
            onPower={(on) => power(item, on)}
            onRemove={
              item.usb?.added
                ? () => void run('out', () => controlService.removeUsbCamera(item.id), `Đã gỡ camera "${shortName(item.name)}"`)
                : added && (() => void run('out', () => controlService.takeOutMedia(added.id), `Đã gỡ "${shortName(item.name)}", còn giữ ở mục Đã dùng`))
            }
            onRotate={(degrees) =>
              void run('rotate', () => controlService.rotateSource(item.id, degrees), degrees ? `Đã xoay ${item.name}: ${degrees}°` : `${item.name}: hết xoay`)
            }
            onZoom={(body) => void run('zoom', () => controlService.zoomSource(item.id, body))}
            onLimit={(max) => {
              if (!camera) return
              const done = max ? `${camera.name}: tối đa ${CAMERA_QUALITY_NAME[max]}` : `${camera.name}: đã bỏ giới hạn độ nét`
              void run('limit', () => controlService.limitCamera(camera.id, max), done)
            }}
          />
        )
      })}
    </section>
  )
}
