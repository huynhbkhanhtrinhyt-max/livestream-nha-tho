import { CAMERA_QUALITY_NAME, type CameraQuality, type CameraView } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ACTION } from './compact'

/**
 * Người vận hành giới hạn độ nét của 1 điện thoại (Daniel chốt 24/12). Mức cao nhất của máy = không giới hạn.
 * Chưa gửi hình hoặc chưa biết máy quay được mức nào thì không hiện.
 */
export function CameraQualityRow({ camera, disabled, onLimit }: { camera: CameraView; disabled: boolean; onLimit: (max: CameraQuality | null) => void }) {
  const highest = camera.qualities[camera.qualities.length - 1]
  if (!camera.publishing || !highest || camera.qualities.length < 2) return null
  const current = camera.maxQuality ?? highest

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-t px-3 py-2 desk:py-1" role="group" aria-label={`Độ nét tối đa của ${camera.name}`}>
      <span className="mr-1 text-sm text-muted-foreground desk:text-xs">Độ nét tối đa:</span>
      {camera.qualities.map((quality) => (
        <Button
          key={quality}
          variant={quality === current ? 'default' : 'outline'}
          aria-pressed={quality === current}
          disabled={disabled}
          className={cn('min-w-14 px-3', ACTION, quality === current && 'disabled:opacity-100')}
          onClick={() => {
            if (quality !== current) onLimit(quality === highest ? null : quality)
          }}
        >
          {CAMERA_QUALITY_NAME[quality]}
        </Button>
      ))}
    </div>
  )
}
