import type { ReactNode } from 'react'
import { Camera } from 'lucide-react'
import type { CameraView, ObsState, TransitionKind } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { ConnectionNote } from '../ConnectionNote'

const TRANSITIONS: Array<{ kind: TransitionKind; label: string }> = [
  { kind: 'fade', label: 'Mờ dần' },
  { kind: 'cut', label: 'Cắt ngay' },
]

interface Props {
  obs: ObsState
  thumbs: Record<string, string>
  transition: TransitionKind | null
  /** Điện thoại làm camera: cảnh trùng tên thì hiện "Ngừng kết nối" / "Mạng yếu" trong ô. */
  cameras: CameraView[]
  /** Nút thêm (vd "Thêm điện thoại làm camera") đặt cuối lưới. */
  action?: ReactNode
}

/**
 * Lưới cảnh của Phòng phát (Daniel chốt 18/12): mỗi cảnh 1 ô có ảnh nhỏ (1 hình/giây), bấm là lên sóng ngay.
 * Viền đỏ + "LÊN SÓNG" = cảnh đang phát.
 */
export function SceneGrid({ obs, thumbs, transition, cameras, action }: Props) {
  const { busy, run } = useRunAction()
  const ready = obs.status === 'ready'

  const choose = (scene: string) => {
    if (scene !== obs.currentScene) void run('scene', () => controlService.setScene(scene), `Lên sóng: ${scene}`)
  }

  return (
    <div className="space-y-3">
      {!ready ? (
        <p className="text-sm text-muted-foreground">Mở OBS để chọn cảnh.</p>
      ) : obs.scenes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Chưa có cảnh nào trong OBS (nhờ người kỹ thuật tạo).</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {obs.scenes.map((scene) => {
            const onAir = scene === obs.currentScene
            const signal = cameras.find((c) => c.name === scene)?.signal
            return (
              <button
                key={scene}
                type="button"
                disabled={busy !== null}
                aria-pressed={onAir}
                onClick={() => choose(scene)}
                className={cn(
                  'relative flex flex-col overflow-hidden rounded-md border bg-background text-left transition focus-visible:ring-4 focus-visible:ring-amber-400 focus-visible:outline-none',
                  onAir ? 'border-red-600 ring-4 ring-red-600' : 'hover:border-zinc-400',
                )}
              >
                <div className="flex aspect-video items-center justify-center bg-zinc-900">
                  {thumbs[scene] ? (
                    <img src={thumbs[scene]} alt="" className="size-full object-cover" />
                  ) : (
                    <Camera className="size-6 text-zinc-500" />
                  )}
                </div>
                {onAir && (
                  <span className="absolute top-1.5 left-1.5 rounded bg-red-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
                    LÊN SÓNG
                  </span>
                )}
                <div className="px-2 py-1.5 text-sm">
                  <p className={cn('truncate font-medium', onAir && 'text-red-600')}>{scene}</p>
                  {signal === 'lost' && <ConnectionNote tone="lost" compact>Ngừng kết nối</ConnectionNote>}
                  {signal === 'weak' && <ConnectionNote tone="weak" compact>Mạng yếu</ConnectionNote>}
                </div>
              </button>
            )
          })}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Chuyển cảnh:</span>
        {TRANSITIONS.map((t) => (
          <Button
            key={t.kind}
            variant={transition === t.kind ? 'default' : 'outline'}
            aria-pressed={transition === t.kind}
            className="h-10"
            disabled={!ready || busy !== null}
            onClick={() => void run('transition', async () => void (await controlService.setTransition(t.kind)), `Chuyển cảnh: ${t.label}`)}
          >
            {t.label}
          </Button>
        ))}
        {action && <div className="ml-auto">{action}</div>}
      </div>
    </div>
  )
}
