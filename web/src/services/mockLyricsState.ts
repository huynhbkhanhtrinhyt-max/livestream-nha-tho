// Trạng thái giả của "Thiết bị trình chiếu": sửa danh sách máy rồi tính lại thứ lên hình, giống lyricsService của server (bản rút gọn).
// mockProjectors.ts và mockSlideDeck.ts dùng chung.
import { layoutLyrics, parseTitle, type LyricsState, type OverlayDisplay } from '@shared/protocol'
import { getDashboard, update } from './mockStore'

let imageVersion = 1
/** Máy trình chiếu vừa gửi ảnh slide mới. */
export const nextMockImage = (): void => void imageVersion++

function textDisplay(slide: NonNullable<LyricsState['projectors'][number]['slide']>): OverlayDisplay | null {
  if (slide.kind === 'lyrics') return { kind: 'lyrics', lines: layoutLyrics(slide.text) }
  if (slide.kind === 'title') return { kind: 'title', ...parseTitle(slide.text, { showName: slide.showName }) }
  return null
}

/** Qua HDMI: hình do OBS vẽ; lớp này chỉ vẽ Lời tự động (chữ qua mạng). */
function hdmiDisplay(lyrics: LyricsState): OverlayDisplay | null {
  if (lyrics.hdmi.settings.mode !== 'lyrics') return null
  const slide = lyrics.projectors.find((p) => p.id === lyrics.activeId && p.online)?.slide
  return slide ? textDisplay(slide) : null
}

/** Máy này: hình do OBS lấy thẳng từ màn hình máy chiếu; lớp này chỉ vẽ Lời tự động. */
function localDisplay(lyrics: LyricsState): OverlayDisplay | null {
  const slide = lyrics.projectors.find((p) => p.id === lyrics.local.deviceId)?.slide
  return slide && lyrics.local.settings.mode === 'lyrics' ? textDisplay(slide) : null
}

function displayOf(lyrics: LyricsState): OverlayDisplay | null {
  if (lyrics.source === 'local') return localDisplay(lyrics)
  if (lyrics.source === 'hdmi') return hdmiDisplay(lyrics)
  const device = lyrics.projectors.find((p) => p.id === lyrics.activeId)
  const slide = device?.online ? device.slide : null
  if (!device || !slide || device.settings.mode === 'off') return null
  const { mode, corner, size } = device.settings
  if (mode === 'window' || mode === 'full') return { kind: 'slide', size: mode, corner, scale: size, version: imageVersion }
  return textDisplay(slide)
}

export function setLyrics(change: (lyrics: LyricsState) => LyricsState): LyricsState {
  update((d) => {
    const lyrics = change(d.lyrics)
    return { ...d, lyrics: { ...lyrics, display: displayOf(lyrics) } }
  })
  return getDashboard().lyrics
}

export function patchDevice(id: string, change: (p: LyricsState['projectors'][number]) => LyricsState['projectors'][number]) {
  return setLyrics((l) => ({ ...l, projectors: l.projectors.map((p) => (p.id === id ? change(p) : p)) }))
}
