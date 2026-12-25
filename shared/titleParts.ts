// Slide tựa đề: nhận ra từng dòng là THỂ LOẠI / HÌNH THỨC (đơn ca, tốp ca…) / NGƯỜI TRÌNH BÀY / TÊN BÀI rồi luôn xếp theo 1 mẫu (Daniel chốt 25/12):
// tên bài to ở trên, 1 dòng phụ "Biệt Thánh Ca · Đơn ca: Phúc Khang", dù slide gõ thứ tự nào. Dấu hiệu dùng, từ chắc tới yếu:
// nhãn trong titleWords.ts → cỡ chữ to nhất trên slide (`mainLine`) → tên bài FreeShow → họ tên người Việt → thứ tự dòng.
import { CREDITS, fold, FORM_TAILS, FORMS, GENRE_SHORT, GENRES, GROUPS, HONORIFICS, NAME_SYLLABLES, NOT_NAMES, SURNAMES, TITLE_SYLLABLES } from './titleWords'

export interface TitleHints {
  /** FreeShow: tên show (thường là tên bài hát). */
  showName?: string | null
  /** Dòng có cỡ chữ to hẳn so với phần còn lại của slide (nhiều dòng nối bằng \n). */
  mainLine?: string | null
}

type Role = 'genre' | 'form' | 'credit'
interface Part {
  role: Role | null
  /** Nhãn ("Biệt Thánh Ca", "Đơn ca"); dòng không có nhãn thì là cả dòng. */
  text: string
  /** Phần sau nhãn ("Minh Quân" trong "Đơn ca: Minh Quân"). */
  tail: string
}

const either = (list: string[]) => list.join('|')
const NUMBER = String.raw`(?:\s+(?:so\s+)?(?:\d+(?:\s*[&,-]\s*\d+)*|[ivx]+))?`
const LABELS: Array<[Role, RegExp]> = [
  ['genre', new RegExp(`^(?:${either(GENRES)})${NUMBER}(?=$|\\W)`, 'i')],
  ['form', new RegExp(`^(?:${either(FORMS)})(?:\\s+(?:${either(FORM_TAILS)}))?(?=$|\\W)`, 'i')],
  ['credit', new RegExp(`^(?:${either(CREDITS)})(?=$|\\W)`, 'i')],
]
/** Thể loại không lẫn với tên bài: theo sau là chữ thì cũng nhận, không cần ":" ("BTC Ngài Đến", "Thánh Ca 547 Chúc Tôn Chúa"). */
const SURE_GENRE = /^(biet thanh ca|btc|tvchh)\b|\d$/i
const ITEM_NUMBER = /^\d{1,2}[.)]\s+/
const EDGE_MARKS = /^[\s:–—|•·*"“”()[\]-]+|[\s:–—|•·*"“”()[\]-]+$/g
const SEPARATOR = /\s+[-–—|•·]\s+|\s*[()[\]]\s*/

const lower = (text: string) => text.normalize('NFC').toLocaleLowerCase('vi')
const syllables = (text: string) => text.split(/\s+/).filter(Boolean)
const hasLetter = (text: string) => /\p{L}/u.test(text)
export const isAllCaps = (text: string) => hasLetter(text) && text === text.toLocaleUpperCase('vi')
/** Mọi từ đều viết hoa chữ đầu: kiểu tên bài, tên người; lời hát chỉ viết hoa đầu câu. */
export const isTitleCase = (text: string) => syllables(text).every((word) => /^[^\p{L}]*(\p{Lu}|$)/u.test(word))

/** Bỏ "Anh", "Cô", "MS"… ở đầu; không có thì null. */
function withoutHonorific(text: string): string | null {
  const found = HONORIFICS.find((h) => lower(text).startsWith(`${h} `) || lower(text).startsWith(`${h}. `))
  return found ? text.slice(found.length).replace(/^\.?\s+/, '') : null
}

function isOnePerson(text: string, sure: boolean): boolean {
  const bare = withoutHonorific(text)
  const name = syllables(bare ?? text)
  if (name.length === 0 || name.length > 5 || (!isTitleCase(text) && !isAllCaps(text))) return false
  const low = name.map(lower)
  if (low.some((s) => TITLE_SYLLABLES.has(s) || /\d/.test(s))) return false
  const known = low.filter((s) => NAME_SYLLABLES.has(s) || SURNAMES.has(s)).length
  if (bare !== null) return known > 0
  if (name.length < 2 || NOT_NAMES.has(low.join(' '))) return false
  if (SURNAMES.has(low[0]) && known >= Math.min(name.length, 2)) return true
  return !sure && known === name.length
}

/** Tên 1 hay nhiều người ("Minh Quân", "Thanh Hải - Ngọc Trinh", "Anh Phúc Khang"). `sure`: chỉ nhận khi có họ, xưng hô hoặc từ 2 người. */
export function isPersonName(text: string, sure = false): boolean {
  const people = text.split(/\s*[-–,&+/]\s+|\s+và\s+|\s+[-–]\s*/).filter(Boolean)
  return people.length > 0 && people.length <= 6 && people.every((p) => isOnePerson(p, sure && people.length < 2))
}

/** Tên một ban / nhóm ("Nam Ban", "Ban Hát Lễ", "Lớp Sa-mu-ên"). */
export function isGroupName(text: string): boolean {
  const low = lower(text)
  if (!GROUPS.some((g) => low === g || low.startsWith(`${g} `)) || /[.,;:!?…]$/.test(text)) return false
  return syllables(text).length <= 8 && !syllables(low).some((s) => ['chúa', 'ngài', 'con', 'tôi'].includes(s))
}
const isPerformer = (text: string, sure = false) => isGroupName(text) || isPersonName(text, sure)

function readPart(raw: string): Part {
  const text = raw.replace(ITEM_NUMBER, '').replace(EDGE_MARKS, '').trim() || raw.trim()
  const plain = { role: null, text, tail: '' }
  for (const [role, label] of LABELS) {
    // fold giữ nguyên số ký tự với chữ đã ghép dấu (NFC) nên vị trí khớp dùng được cho chữ gốc.
    const source = text.normalize('NFC')
    const match = label.exec(fold(source))
    if (!match) continue
    const head = source.slice(0, match[0].length)
    const after = source.slice(match[0].length)
    const tail = after.replace(EDGE_MARKS, '').trim()
    const marked = /^\s*[:–—|-]/.test(after) || raw.trim().endsWith(':')
    if (!tail) return { role, text: head, tail: '' }
    if (marked || (role === 'genre' ? SURE_GENRE.test(match[0]) : isPerformer(tail))) return { role, text: head, tail }
    return plain
  }
  return plain
}

/** Tách 1 dòng thành nhiều phần khi có phần là nhãn / người hát ("Ngài Đến - Đơn ca", "Ngài Đến (Trần Long)"); không thì giữ nguyên dòng. */
function readLine(line: string): Part[] {
  const pieces = line.split(SEPARATOR).filter((piece) => hasLetter(piece))
  if (pieces.length > 1 && !/:/.test(pieces[0])) {
    const parts = pieces.map(readPart)
    const known = parts.filter((p) => p.role !== null || isPerformer(p.text)).length
    if (known > 0 && known < parts.length + (parts.some((p) => p.role) ? 1 : 0)) return parts
  }
  return [readPart(line)]
}

/** "Trình bày" / "Đơn ca" ở 1 dòng, tên người ở dòng dưới: gộp lại. */
function joinLabels(parts: Part[]): Part[] {
  const joined: Part[] = []
  for (const part of parts) {
    const last = joined.at(-1)
    const waiting = last && last.tail === '' && (last.role === 'credit' || (last.role === 'form' && isPerformer(part.text)))
    if (waiting && part.role === null) last.tail = part.text
    else joined.push({ ...part })
  }
  return joined
}

export const readParts = (lines: string[]): Part[] => joinLabels(lines.flatMap(readLine))

const same = (a: string, b: string) => fold(a).toLowerCase().replace(/[^a-z0-9]/g, '') === fold(b).toLowerCase().replace(/[^a-z0-9]/g, '')
const contains = (a: string, b: string) => fold(a).toLowerCase().includes(fold(b).toLowerCase())

/** Dòng phụ gõ IN HOA hết thì hạ xuống viết hoa đầu từ, để dòng phụ luôn cùng 1 kiểu; chữ tắt (MS, CS) giữ nguyên. */
function calm(text: string): string {
  if (!isAllCaps(text) || text.length <= 3) return text
  return syllables(text).map((w) => (/^[^AEIOUY\p{M}]{2,4}$/u.test(w.normalize('NFD')) ? w : w[0] + w.slice(1).toLocaleLowerCase('vi'))).join(' ')
}

/** Trong các dòng không nhãn, chọn dòng nào là tên bài; còn lại là người trình bày hoặc chữ thêm. */
function pickTitle(lines: string[], hints: TitleHints, labelled: boolean): { title: string[]; people: string[]; extra: string[] } {
  const people = lines.filter((l) => isGroupName(l) || (lines.length > 1 && isPersonName(l, true)))
  let rest = lines.filter((l) => !people.includes(l))
  if (rest.length === 0) return people.length > 1 && !labelled ? { title: [people[0]], people: people.slice(1), extra: [] } : { title: [], people, extra: [] }
  const split = (title: string[]) => {
    const others = rest.filter((l) => !title.includes(l))
    return { title, people: [...others.filter((l) => isPersonName(l)), ...people], extra: others.filter((l) => !isPersonName(l)) }
  }
  const main = (hints.mainLine ?? '').split('\n').filter(Boolean)
  const biggest = rest.filter((l) => main.some((m) => same(m, l) || contains(m, l)))
  if (biggest.length > 0 && (biggest.some((l) => !isPersonName(l)) || rest.every((l) => isPersonName(l)))) return split(biggest)
  const show = hints.showName
  const named = show ? rest.filter((l) => same(l, show)) : []
  if (named.length > 0) return split(named)
  if (rest.length === 1) {
    // FreeShow: slide chỉ có tên người, tên bài nằm ở tên show.
    if (show && isPersonName(rest[0]) && !contains(show, rest[0])) return { title: [], people: [...rest, ...people], extra: [] }
    return split(rest)
  }
  const names = rest.filter((l) => isPersonName(l))
  if (names.length > 0 && names.length < rest.length) {
    people.unshift(...names)
    rest = rest.filter((l) => !names.includes(l))
    if (labelled) return { title: rest, people, extra: [] }
  }
  return labelled ? { title: rest, people, extra: [] } : { title: [rest[0]], people, extra: rest.slice(1) }
}

/** Xếp slide tựa đề về 1 mẫu: tên bài + dòng phụ. */
export function composeTitle(lines: string[], hints: TitleHints = {}): { title: string; subtitle: string | null } {
  const parts = readParts(lines)
  const genres = parts.filter((p) => p.role === 'genre')
  const forms = parts.filter((p) => p.role === 'form')
  const credits = parts.filter((p) => p.role === 'credit')
  const plain = parts.filter((p) => p.role === null).map((p) => p.text)

  // "Biệt Thánh Ca: Ban Thanh Niên" + tên bài ở dòng khác: phần sau nhãn là người hát, không phải tên bài.
  const tails = genres.map((g) => g.tail).filter(Boolean)
  const groupTails = plain.some((l) => !isPerformer(l)) ? tails.filter((t) => isPerformer(t, true)) : []
  let title = tails.filter((t) => !groupTails.includes(t))
  let people: string[]
  let extra: string[] = []
  if (title.length > 0) {
    people = plain.filter((l) => isPerformer(l))
    const more = plain.filter((l) => !people.includes(l))
    // Tên bài dài xuống dòng: cùng kiểu chữ IN HOA thì nối tiếp.
    if (title.some(isAllCaps) && more.every(isAllCaps)) title = [...title, ...more]
    else extra = more
  } else ({ title, people, extra } = pickTitle(plain, hints, parts.length > plain.length))
  people = [...groupTails, ...people]

  // "Đơn ca: Ngài Đến" mà không còn dòng nào khác: phần sau nhãn không giống tên người thì là tên bài.
  const formTails = forms.map((f) => f.tail).filter(Boolean)
  if (title.length === 0 && !hints.showName) title = formTails.filter((t) => !isPerformer(t))
  people = [...formTails.filter((t) => !title.includes(t)), ...people]

  const show = hints.showName && !genres.some((g) => same(g.text, hints.showName ?? '')) ? hints.showName : ''
  let name = title.join(' ') || show
  let genre = genres.map((g) => GENRE_SHORT[fold(g.text).toLowerCase().split(' ')[0]]?.concat(g.text.replace(/^\S+/, '')) ?? calm(g.text))
  if (!name) {
    // Không có tên bài ở đâu cả: lấy thể loại, không nữa thì lấy người hát làm dòng to.
    if (genre.length > 0) [name, ...genre] = genre
    else if (people.length > 0) [name, ...people] = people
    else name = lines.join(' ')
  }
  const who = people.map(calm)
  const form = calm(forms.map((f) => f.text).join(' · '))
  const by = form && who.length > 0 ? [`${form}: ${who.join(' - ')}`] : [form, ...who]
  const credit = credits.filter((c) => !people.some((p) => same(p, c.tail))).map((c) => (c.tail ? `${calm(c.text)}: ${calm(c.tail)}` : ''))
  const subtitle = [...genre, ...by, ...extra, ...credit].filter((s) => s && !same(s, name)).join(' · ')
  return { title: name, subtitle: subtitle || null }
}
