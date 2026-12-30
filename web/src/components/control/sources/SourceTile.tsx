import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Power, Smartphone, X } from 'lucide-react'
import { CAMERA_QUALITY_NAME, isHeavyMode, qualityOf, type CameraMode, type CameraQuality, type CameraView, type MediaView, type ObsSource, type SourceZoomBody, type StudioAudio } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ConnectionNote } from '../ConnectionNote'
import { MediaRow } from '../media/MediaRow'
import { CameraQualityRow } from './CameraQualityRow'
import { REMOVE, TOOL } from './compact'
import { RotateControl } from './RotateControl'
import { SourceSound } from './SourceSound'
import { LookRow, ZoomControl } from './ZoomControl'

/**
 * Đủ rộng thì các nút nằm cùng hàng với tên, không thì xuống hàng dưới. Có thêm nút loa hoặc nút tắt camera thì cần rộng hơn, kẻo tên bị ép thành 1 cột chữ
 * (29/12). Máy tính nút nhỏ nên gần như lúc nào cũng vừa 1 hàng.
 */
const DESK_ROW = {
  row: 'desk:@[23rem]:flex-nowrap',
  tools: 'desk:py-1 desk:@[23rem]:order-none desk:@[23rem]:basis-auto desk:@[23rem]:border-t-0 desk:@[23rem]:border-l desk:@[23rem]:py-0',
  space: 'desk:@[23rem]:block',
}
const ONE_ROW = {
  plain: { row: '@[28rem]:flex-nowrap', tools: '@[28rem]:order-none @[28rem]:basis-auto @[28rem]:border-t-0 @[28rem]:border-l @[28rem]:py-0', space: '@[28rem]:block' },
  more: { row: '@[37rem]:flex-nowrap', tools: '@[37rem]:order-none @[37rem]:basis-auto @[37rem]:border-t-0 @[37rem]:border-l @[37rem]:py-0', space: '@[37rem]:block' },
}

/** "4K · 30 hình/giây" */
const describeMode = (mode: CameraMode) => `${CAMERA_QUALITY_NAME[qualityOf(mode)]}${mode.rate ? ` · ${mode.rate} hình/giây` : ''}`

/** Dưới tên nguồn của 1 điện thoại: đang gửi mức nào + có gì cần chú ý. */
function CameraNotes({ camera }: { camera: CameraView }): ReactNode {
  if (camera.signal === 'lost') return <ConnectionNote tone="lost" compact>Ngừng kết nối: mở lại link trên điện thoại</ConnectionNote>
  if (!camera.publishing) return <span className="text-xs font-normal text-muted-foreground">Chưa gửi hình</span>
  return (
    <>
      {camera.mode && <span className="text-xs font-normal text-muted-foreground">{describeMode(camera.mode)}</span>}
      {camera.signal === 'weak' && <ConnectionNote tone="weak" compact>Mạng yếu: đưa điện thoại gần wifi</ConnectionNote>}
      {camera.mode && isHeavyMode(camera.mode) && <ConnectionNote tone="weak" compact>Dùng nhiều wifi</ConnectionNote>}
    </>
  )
}

interface Props {
  source: ObsSource
  /** Đang hiện ở cửa sổ nhỏ trên slide. */
  small: boolean
  icon: LucideIcon
  /** Nguồn này là điện thoại làm camera. */
  camera?: CameraView
  /** Nguồn này là ảnh / video thêm bằng nút [Ảnh / video]. */
  media?: MediaView
  /** Video, điện thoại làm camera: có nút loa. */
  sound?: StudioAudio
  disabled: boolean
  onShow: () => void
  onRotate: (degrees: number) => void
  onZoom: (body: SourceZoomBody) => void
  onLimit: (max: CameraQuality | null) => void
  /** Camera cắm vào máy: bật / tắt (29/12). */
  onPower: (on: boolean) => void
  /** Chỉ nguồn thêm bằng phần mềm: ảnh / video (file vẫn ở mục Đã dùng), camera. Nguồn thêm tay trong OBS không có, khỏi xoá nhầm. */
  onRemove?: () => void
  /** Không có nút ✕ mà hàng khác có: chừa chỗ. */
  removeSpace?: boolean
}

/**
 * 1 nguồn (Daniel chốt 24/12): bấm vào tên = chiếu; bên phải nút loa (video, điện thoại, 29/12) + zoom (25/12) + xoay hình; đang zoom thì có hàng mũi tên dời chỗ nhìn;
 * điện thoại có thêm hàng giảm độ nét, video có hàng tạm dừng / lặp, ảnh / video và camera thêm bằng phần mềm có nút ✕ gỡ ở cuối hàng (26/12), camera cắm vào máy có nút bật / tắt (29/12). Cột hẹp hoặc điện thoại: zoom +
 * xoay xuống hàng dưới, ✕ ở lại cạnh tên.
 */
export function SourceTile({ source, small, icon, camera, media, sound, disabled, onShow, onRotate, onZoom, onLimit, onPower, onRemove, removeSpace }: Props) {
  const Icon = camera ? Smartphone : icon
  const { usb } = source
  const oneRow = sound || usb ? ONE_ROW.more : ONE_ROW.plain
  return (
    <div className={cn('@container overflow-hidden rounded-md border bg-background', source.visible && 'border-2 border-red-600')}>
      <div className={cn('flex flex-wrap items-stretch', oneRow.row, DESK_ROW.row)}>
        <Button
          variant="ghost"
          aria-pressed={source.visible}
          disabled={disabled}
          className={cn(
            'h-auto min-h-14 min-w-0 flex-1 basis-0 justify-start gap-2 rounded-none py-2 text-left text-sm font-semibold whitespace-normal desk:min-h-9 desk:px-3 desk:py-1 desk:text-[13px]',
            usb?.off && 'text-muted-foreground',
            source.visible && 'bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-700 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950 dark:hover:text-red-300',
          )}
          onClick={onShow}
        >
          <Icon className="size-4 shrink-0 desk:size-3.5" />
          <span className={cn('flex min-w-0 flex-1 flex-col gap-0.5', !camera && 'desk:flex-row desk:items-center desk:gap-2')}>
            {/* Ảnh tải từ điện thoại hay có tên dài không dấu cách: cho ngắt giữa chữ, tối đa 2 dòng (26/12). */}
            <span className="line-clamp-2 wrap-anywhere desk:line-clamp-1" title={source.name}>
              {source.name}
            </span>
            {camera && <CameraNotes camera={camera} />}
            {usb?.off ? (
              <span className="shrink-0 text-xs font-normal">Đang tắt</span>
            ) : (
              source.visible && <span className="shrink-0 text-xs font-bold desk:text-[10px]">{small ? 'ĐANG HIỆN NHỎ' : 'ĐANG HIỆN'}</span>
            )}
          </span>
        </Button>
        <div className={cn('order-3 flex basis-full items-center justify-between gap-1.5 border-t px-2 py-1.5 desk:justify-end desk:gap-1.5', oneRow.tools, DESK_ROW.tools)}>
          {sound && <SourceSound audio={sound} visible={source.visible} obsReady isPhone={camera !== undefined} />}
          {usb && (
            <Button
              variant="outline"
              size="icon"
              className={cn(TOOL, 'shrink-0', usb.off ? 'text-muted-foreground' : 'border-green-600 text-green-700 hover:text-green-700 dark:text-green-400')}
              disabled={disabled}
              aria-pressed={!usb.off}
              aria-label={`${usb.off ? 'Bật' : 'Tắt'} camera ${source.name}`}
              title={usb.off ? 'Camera đang tắt, bấm để bật' : 'Camera đang chạy, bấm để tắt cho nhẹ máy'}
              onClick={() => onPower(usb.off)}
            >
              <Power />
            </Button>
          )}
          {!usb?.off && (
            <>
              <ZoomControl name={source.name} zoom={source.zoom} disabled={disabled} onZoom={onZoom} />
              <RotateControl name={source.name} rotation={camera?.rotation ?? source.rotation} disabled={disabled} onRotate={onRotate} />
            </>
          )}
        </div>
        {!onRemove && removeSpace && <span className={cn('hidden w-11.5 shrink-0 desk:w-8.5', oneRow.space, DESK_ROW.space)} />}
        {onRemove && (
          <Button
            variant="ghost"
            size="icon"
            className={cn(TOOL, REMOVE, 'mr-1.5 size-10 self-center')}
            disabled={disabled}
            aria-label={`Gỡ ${source.name}`}
            title={usb ? 'Gỡ camera khỏi cảnh' : 'Gỡ khỏi cảnh, vẫn giữ ở mục Đã dùng'}
            onClick={onRemove}
          >
            <X />
          </Button>
        )}
      </div>
      {media && <MediaRow item={media} visible={source.visible} disabled={disabled} />}
      <LookRow name={source.name} zoom={source.zoom} disabled={disabled} onZoom={onZoom} />
      {camera && <CameraQualityRow camera={camera} disabled={disabled} onLimit={onLimit} />}
    </div>
  )
}
