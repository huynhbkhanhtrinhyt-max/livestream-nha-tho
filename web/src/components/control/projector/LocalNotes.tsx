import type { LyricsState } from '@shared/protocol'
import { ConnectionNote } from '../ConnectionNote'
import { FreeshowFix } from './FreeshowFix'

/** Chỗ `LocalStatus` ở đầu thẻ cuộn tới. */
export const LOCAL_NOTES_ID = 'local-notes'

/**
 * Cuối thẻ, kiểu "Máy này" (Daniel chốt 26/12: câu báo nằm dưới cùng, nhường chỗ trên cho bảng slide): câu vàng khi có việc cần làm, khung chỉnh
 * FreeShow (chưa bật API thì khung đó đã thay chỗ bảng slide), câu nhắc của máy 1 màn hình. Không có gì để nói thì không hiện: câu "trên hình chỉ có camera"
 * bỏ 29/12 theo ý Daniel.
 */
export function LocalNotes({ lyrics }: { lyrics: LyricsState }) {
  const { screens, problem, freeshowFix, freeshowApi, front, offScreen, asPicture } = lyrics.local
  const fixHere = freeshowFix && freeshowApi !== 'off'
  // 1 màn hình (26/12): cửa sổ trình chiếu che kín cửa sổ này, người mới không biết quay lại bằng cách nào.
  const oneScreen = screens.length === 1 && !problem && !asPicture // chiếu bằng ảnh thì không có cửa sổ nào che
  if (!problem && !fixHere && !oneScreen) return null

  return (
    <div id={LOCAL_NOTES_ID} className="space-y-2 border-t pt-3 text-sm text-muted-foreground">
      {fixHere ? <FreeshowFix title={problem ?? 'FreeShow chưa mở được cửa sổ chiếu.'} showing={front === 'freeshow'} /> : problem && <ConnectionNote tone="weak">{problem}</ConnectionNote>}
      {oneScreen && <p>{offScreen ? 'FreeShow đang chiếu thẳng lên live, không hiện trên màn hình máy này.' : 'Slide che kín màn hình thì bấm Alt + Tab để quay lại đây, slide vẫn ở trên live.'}</p>}
    </div>
  )
}
