import { AppWindow, Camera, Clapperboard, Globe, Image, Layers, Monitor, Smartphone, Square, type LucideIcon } from 'lucide-react'
import { cameraSourceName, type CameraView, type ObsSourceKind, type ObsSources, type ObsStatus } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { ConnectionNote } from '../ConnectionNote'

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
  /** Điện thoại làm camera: nút nguồn của điện thoại hiện "Chưa gửi hình" / "Mạng yếu" / "Ngừng kết nối". */
  cameras?: CameraView[]
}

/** Dòng tình trạng dưới tên nguồn của 1 điện thoại; ổn thì không hiện gì. */
function CameraNote({ camera }: { camera: CameraView }) {
  if (camera.signal === 'lost') return <ConnectionNote tone="lost" compact>Ngừng kết nối: mở lại trang trên điện thoại</ConnectionNote>
  if (camera.signal === 'weak') return <ConnectionNote tone="weak" compact>Mạng yếu: đưa điện thoại gần wifi</ConnectionNote>
  if (!camera.publishing) return <span className="text-[0.75em] font-normal text-muted-foreground">Chưa gửi hình</span>
  return null
}

/**
 * Nguồn trong cảnh đang phát, như bảng Sources của OBS (Daniel chốt 21/12): bấm 1 nguồn = chỉ chiếu nguồn đó, các
 * nguồn khác trong cảnh ẩn đi. Lớp tự động (Lời bài hát, hình HDMI) không nằm ở đây. OBS chưa sẵn sàng thì ẩn (nút
 * chọn cảnh ngay trên đã báo). Có ở thẻ Xem live, tab Phát sóng (điện thoại) và Phòng phát (22/12): điện thoại làm
 * camera và Chrome cho live được tự thêm vào đây (đang ẩn).
 */
export function SourceButtons({ status, sources, cameras = [] }: Props) {
  const { busy, run } = useRunAction()
  if (status !== 'ready' || !sources.scene) return null
  const visibleCount = sources.items.filter((item) => item.visible).length
  const cameraOf = (name: string) => cameras.find((camera) => cameraSourceName(camera.name) === name)

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">
        Nguồn trong cảnh
        <span className="hidden font-normal text-muted-foreground sm:inline"> · bấm để chỉ chiếu nguồn đó</span>
      </h3>
      {sources.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Cảnh "{sources.scene}" chưa có nguồn hình nào (thêm trong OBS).</p>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {sources.items.map((item) => {
            const camera = cameraOf(item.name)
            const Icon = camera ? Smartphone : KIND_ICON[item.kind]
            const onlyOne = item.visible && visibleCount === 1
            return (
              <Button
                key={item.id}
                variant="outline"
                aria-pressed={item.visible}
                disabled={busy !== null}
                className={cn(
                  'h-auto min-h-11 justify-start gap-2 py-2 text-left text-sm font-semibold whitespace-normal',
                  item.visible && 'border-2 border-red-600 bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-700',
                )}
                onClick={() => {
                  if (!onlyOne) void run('source', () => controlService.showSource(item.id), `Đang chiếu: ${item.name}`)
                }}
              >
                <Icon className="size-4 shrink-0" />
                <span className="flex min-w-0 flex-1 flex-col">
                  {item.name}
                  {camera && <CameraNote camera={camera} />}
                </span>
                {item.visible && <span className="text-xs font-bold">ĐANG HIỆN</span>}
              </Button>
            )
          })}
        </div>
      )}
    </section>
  )
}
