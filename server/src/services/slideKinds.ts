// File PowerPoint này là game / có hiệu ứng phải dùng PowerPoint thật, hay chỉ là slide thường (Daniel chốt 1/1/2027: máy tự nhận, người dùng không phải chọn).
// Nhìn bên trong file trước, từ khoá chỉ là phụ. Nghi ngờ thì coi là cần PowerPoint thật: nhầm chiều này chỉ tốn máy hơn, nhầm chiều kia là mất hiệu ứng.
import path from 'node:path'
import type { DeckKind } from '../../../shared/protocol'
import type { FolderFile } from '../lib/folderFiles'
import { log } from '../lib/log'
import { withZip } from '../lib/zipText'

const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase()
/** Có dấu hay không dấu đều nhận. */
const CLEAR = /\b(tro choi|mini ?games?|games?|gameshow|trac nghiem|quiz(zes)?|trivia|rung chuong vang|(ai la )?trieu phu|vong quay may man|olympia|chiec non ky dieu|duoi hinh bat chu|giai ma buc tranh|jeopardy|(family|friendly|bible) feud|millionaire|wheel of fortune|bingo|kahoot)\b/
/** Bỏ dấu thì trùng chữ thường gặp trong lời bài hát ("câu đố" và "câu đó"), nên phải đúng dấu; tên file không gõ dấu chữ nào thì mới so không dấu. */
const ACCENTED = ['đố vui', 'câu đố', 'đố kinh thánh', 'ô chữ', 'lật hình', 'mảnh ghép', 'bắt bướm', 'đào vàng']

export function looksLikeGame(text: string): boolean {
  const lower = text.normalize('NFC').toLowerCase()
  const simple = plain(text)
  if (CLEAR.test(simple.replace(/[_.-]+/g, ' '))) return true
  const bare = simple === lower
  return ACCENTED.some((word) => (bare ? new RegExp(`\\b${plain(word)}\\b`).test(simple) : lower.includes(word)))
}

const MEDIA = /^ppt\/media\/.+\.(mp4|m4v|mov|wmv|avi|mpe?g|mkv|mp3|wav|m4a|wma|aac|midi?|gif)$/i
const PROGRAM = /vbaProject|\/activeX\//i
/** Bấm chuột mới hiện · bấm vào hình · nút nhảy slide / chạy chương trình · tự qua slide · chữ hiện rồi biến mất hoặc bay đi (ảnh chụp sẽ chồng hết lên nhau). */
const NEEDS_POWERPOINT = /nodeType="(clickEffect|interactiveSeq)"|<a:hlink(Click|Hover)\b[^>]*action="ppaction|advTm="[1-9]|presetClass="(exit|path)"/
const OLD_FILE = /\.(ppt|pps|pptm|ppsm)$/i

/** null = slide thường. */
export async function inspectDeck(file: string): Promise<DeckKind | null> {
  if (looksLikeGame(path.basename(file, path.extname(file)))) return 'game'
  if (OLD_FILE.test(file)) return 'effects'
  return withZip(file, async (entries, read) => {
    let effects = entries.some(({ name }) => MEDIA.test(name) || PROGRAM.test(name))
    for (const entry of entries.filter(({ name }) => /^ppt\/slides\/slide\d+\.xml$/.test(name))) {
      const xml = await read(entry)
      if (entry.name.endsWith('/slide1.xml') && looksLikeGame([...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(([, text]) => text).join(' '))) return 'game'
      effects ||= NEEDS_POWERPOINT.test(xml)
    }
    return effects ? 'effects' : null
  })
}

/** Nhớ kết quả từng file, sửa file thì xem lại. */
export function createSlideKinds(inspect: (file: string) => Promise<DeckKind | null> = inspectDeck) {
  const known = new Map<string, { stamp: string; kind: Promise<DeckKind | null> }>()
  async function look(file: FolderFile): Promise<DeckKind | null> {
    try {
      return await inspect(file.path)
    } catch (error) {
      log.warn(`Chưa xem được bên trong "${file.name}", coi như cần PowerPoint: ${error instanceof Error ? error.message : String(error)}`)
      return 'effects'
    }
  }
  return {
    of(file: FolderFile): Promise<DeckKind | null> {
      const old = known.get(file.path)
      if (old?.stamp === file.stamp) return old.kind
      const kind = look(file)
      known.set(file.path, { stamp: file.stamp, kind })
      return kind
    },
  }
}

export type SlideKinds = ReturnType<typeof createSlideKinds>
