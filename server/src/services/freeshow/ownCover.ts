// Lúc bài FreeShow tự chiếu vừa đè lên slide PowerPoint (Daniel báo 31/12: chuyển PowerPoint sang FreeShow bị giật). Thứ tự phải là: trang vẽ xong bài hát → cửa
// sổ máy chiếu mới hiện dần · lớp bài hát trong OBS phủ kín → mới tắt hình máy chiếu ở dưới · cuối cùng mới dừng PowerPoint (slideDeck.ts). Làm sớm bước nào là lộ
// camera hoặc màn đen ở bước đó.

/** Trang không báo vẽ xong (chưa mở kịp, video nền nặng): cứ cho cửa sổ hiện. Dài hơn READY_MS của ShowLayer. */
export const READY_WAIT_MS = 1_500
/** Lớp bài hát trong OBS chắc chắn đã phủ kín: READY_MS + PAINT_MS + 0,45 giây mờ dần của ShowLayer, cộng thời gian tin tới nơi. */
export const OWN_COVER_MS = 2_100

/** `run`: số của lần tự chiếu, 0 = không chiếu gì. So theo số, không theo có / không: thôi rồi chiếu lại ngay thì vẫn phải tính lại từ đầu. */
export function createOwnCover({ run, onChange }: { run: () => number; onChange: () => void }) {
  let seen = 0
  let stage: 'off' | 'drawing' | 'drawn' = 'off'
  let covered = false
  let timers: NodeJS.Timeout[] = []

  /** Tự xem lại mỗi lần được hỏi, nên không phụ thuộc ai được báo trước. */
  function look(): void {
    const now = run()
    if (now === seen) return
    seen = now
    timers.forEach(clearTimeout)
    timers = []
    covered = false
    stage = now ? 'drawing' : 'off'
    if (stage === 'off') return
    timers = [
      setTimeout(ready, READY_WAIT_MS),
      setTimeout(() => {
        covered = true
        onChange()
      }, OWN_COVER_MS),
    ]
  }
  function ready(): void {
    look()
    if (stage !== 'drawing') return
    stage = 'drawn'
    onChange()
  }

  return {
    /** Trang trên máy chiếu đã vẽ xong bài hát. */
    ready,
    /** Trang còn đang vẽ: cửa sổ máy chiếu khoan hiện. */
    drawing: (): boolean => (look(), stage === 'drawing'),
    /** Bài hát đã phủ kín hình live. */
    covered: (): boolean => (look(), covered),
  }
}

export type OwnCover = ReturnType<typeof createOwnCover>
