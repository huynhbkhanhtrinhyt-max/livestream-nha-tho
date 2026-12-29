import type { LocalState } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { StatusDot } from '../StatusDot'
import type { Tone } from '../tone'

const CHOICES = [
  { idle: 'none', label: 'Không đổi' },
  { idle: 'media', label: 'Ảnh / video ở Xem live' },
] as const

const STATE: Record<LocalState['backdrop'], { tone: Tone; text: string }> = {
  off: { tone: 'off', text: 'Chưa chọn ảnh / video. Bấm [Ảnh / video] ở thẻ Xem live.' },
  showing: { tone: 'ok', text: 'Máy chiếu đang hiện ảnh / video.' },
  behind: { tone: 'ok', text: 'Đang chiếu slide. Tắt slide là hiện ảnh / video ngay.' },
  'no-screen': { tone: 'warn', text: 'Chưa thấy máy chiếu. Cắm dây rồi bấm phím Windows + P, chọn Extend (Mở rộng).' },
  failed: { tone: 'warn', text: 'Máy này không chiếu được file đang chọn. Chọn ảnh JPG, PNG hoặc video MP4 khác.' },
}

interface Props {
  local: LocalState
  disabled: boolean
  onChange: (idle: LocalState['settings']['idle'], done: string) => void
}

/** Tắt slide thì máy chiếu hiện gì (Daniel chốt 29/12): để nguyên như Windows đang có, hoặc ảnh / video đang chọn ở thẻ Xem live. */
export function BackdropChoice({ local, disabled, onChange }: Props) {
  const { idle } = local.settings
  const { tone, text } = STATE[local.backdrop]

  return (
    <section className="space-y-2 border-t pt-3" aria-label="Khi tắt slide, máy chiếu hiện gì">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Khi tắt slide, máy chiếu hiện:</span>
        {CHOICES.map((choice) => (
          <Button
            key={choice.idle}
            variant={idle === choice.idle ? 'default' : 'outline'}
            aria-pressed={idle === choice.idle}
            className="h-10 px-3"
            disabled={disabled}
            onClick={() => idle !== choice.idle && onChange(choice.idle, choice.idle === 'media' ? 'Tắt slide thì máy chiếu hiện ảnh / video' : 'Máy chiếu để nguyên khi tắt slide')}
          >
            {choice.label}
          </Button>
        ))}
      </div>
      {idle === 'media' && (
        <p className="flex items-start gap-2 text-sm text-muted-foreground" role="status">
          <StatusDot tone={tone} className="mt-[5px]" /> <span className="min-w-0">{text}</span>
        </p>
      )}
    </section>
  )
}
