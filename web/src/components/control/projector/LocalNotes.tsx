import type { LyricsState } from '@shared/protocol'
import { ConnectionNote } from '../ConnectionNote'
import { FreeshowFix } from './FreeshowFix'
import { describeLocalOnAir } from './localText'

/** Chỗ `LocalStatus` ở đầu thẻ cuộn tới. */
export const LOCAL_NOTES_ID = 'local-notes'

/**
 * Cuối thẻ, kiểu "Máy này" (Daniel chốt 26/12: câu báo nằm dưới cùng, nhường chỗ trên cho bảng slide): câu vàng khi có việc cần làm, khung chỉnh
 * FreeShow (chưa bật API thì khung đó đã thay chỗ bảng slide), câu nhắc của máy 1 màn hình, vì sao trên hình chỉ có camera. Không có gì để
 * nói thì không hiện.
 */
export function LocalNotes({ lyrics }: { lyrics: LyricsState }) {
  const { screens, problem, freeshowFix, freeshowApi, front, offScreen } = lyrics.local
  const onAir = describeLocalOnAir(lyrics)
  const fixHere = freeshowFix && freeshowApi !== 'off'
  // 1 màn hình (26/12): cửa sổ trình chiếu che kín cửa sổ này, người mới không biết quay lại bằng cách nào.
  const oneScreen = screens.length === 1 && !problem
  if (!problem && !fixHere && !oneScreen && !onAir) return null

  return (
    <div id={LOCAL_NOTES_ID} className="space-y-2 border-t pt-3 text-sm text-muted-foreground">
      {fixHere ? <FreeshowFix title={problem ?? 'FreeShow chưa mở được cửa sổ chiếu.'} showing={front === 'freeshow'} /> : problem && <ConnectionNote tone="weak">{problem}</ConnectionNote>}
      {oneScreen && <p>{offScreen ? 'FreeShow đang chiếu thẳng lên live, không hiện trên màn hình máy này.' : 'Slide che kín màn hình thì bấm Alt + Tab để quay lại đây, slide vẫn ở trên live.'}</p>}
      {onAir && <p>{onAir}</p>}
    </div>
  )
}
