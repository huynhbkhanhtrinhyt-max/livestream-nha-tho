import type { LyricsState } from '@shared/protocol'
import { ConnectionNote } from '../ConnectionNote'
import { FreeshowFix } from './FreeshowFix'
import { describeLocalOnAir } from './localText'

/** Chỗ `LocalStatus` ở đầu thẻ cuộn tới. */
export const LOCAL_NOTES_ID = 'local-notes'

/**
 * Cuối thẻ, kiểu "Máy này" (Daniel chốt 26/12: câu báo và nút chỉnh nằm dưới cùng, nhường chỗ trên cho bảng slide): câu vàng khi có việc cần làm,
 * nút chỉnh FreeShow, câu nhắc của máy 1 màn hình, vì sao trên hình chỉ có camera. Không có gì để nói thì không hiện.
 */
export function LocalNotes({ lyrics }: { lyrics: LyricsState }) {
  const { screens, problem, freeshowFix, offScreen } = lyrics.local
  const onAir = describeLocalOnAir(lyrics)
  // 1 màn hình (26/12): cửa sổ trình chiếu che kín cửa sổ này, người mới không biết quay lại bằng cách nào.
  const oneScreen = screens.length === 1 && !problem
  if (!problem && !freeshowFix && !oneScreen && !onAir) return null

  return (
    <div id={LOCAL_NOTES_ID} className="space-y-2 border-t pt-3 text-sm text-muted-foreground">
      {problem && <ConnectionNote tone="weak">{problem}</ConnectionNote>}
      {freeshowFix && <FreeshowFix />}
      {oneScreen && <p>{offScreen ? 'FreeShow đang chiếu thẳng lên live, không hiện trên màn hình máy này.' : 'Slide che kín màn hình thì bấm Alt + Tab để quay lại đây, slide vẫn ở trên live.'}</p>}
      {onAir && <p>{onAir}</p>}
    </div>
  )
}
