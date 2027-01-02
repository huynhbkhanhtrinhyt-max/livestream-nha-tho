// Kết quả bầu cử thành file Excel để làm biên bản (Daniel chốt 2/1/2027).
import type { Election } from '../../../shared/protocol'
import { voteBoard } from '../../../shared/voteRules'
import { writeZip, XML, xmlText } from '../lib/zipWrite'

const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006'
const RESULT = { elected: 'Đắc cử', tied: 'Bằng phiếu, cần biểu quyết lại' }

type Cell = string | number | null
/** `style` 1 = chữ đậm. */
const cell = (value: Cell, style: number): string =>
  value === null ? '<c/>' : typeof value === 'number' ? `<c s="${style}"><v>${value}</v></c>` : `<c s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`
const row = (cells: Cell[], style = 0): string => `<row>${cells.map((value) => cell(value, style)).join('')}</row>`

export function voteSheet(election: Election): Buffer {
  const board = voteBoard(election)
  const rows = [
    row([election.title], 1),
    row(['Ngày', new Date(election.createdAt).toLocaleDateString('vi-VN')]),
    row(['Trạng thái', election.finished ? 'Đã kết thúc kiểm phiếu' : 'Đang kiểm phiếu, chưa kết thúc']),
    row(['Số người cần bầu', election.seats ?? 'Chưa nhập']),
    row(['Số lá phiếu hợp lệ', election.ballots ?? 'Chưa nhập']),
    row(['Tổng số phiếu bầu', board.total]),
    row([]),
    row(['Hạng', 'Họ và tên', 'Số phiếu', 'Phần trăm', 'Quá bán', 'Kết quả'], 1),
    ...board.rows.map(({ rank, name, votes, percent, majority, result }) => row([rank, name, votes, percent === null ? null : `${percent.toLocaleString('vi-VN')}%`, majority ? 'Có' : null, result && RESULT[result]])),
  ]
  const part = (name: string, type: string) => `<Override PartName="/${name}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${type}+xml"/>`
  return writeZip([
    { name: '[Content_Types].xml', data: `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${part('xl/workbook.xml', 'sheet.main')}${part('xl/worksheets/sheet1.xml', 'worksheet')}${part('xl/styles.xml', 'styles')}</Types>` },
    { name: '_rels/.rels', data: `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', data: `${XML}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="Kết quả" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>` },
    { name: 'xl/styles.xml', data: `${XML}<styleSheet xmlns="${MAIN}"><fonts count="2"><font><sz val="12"/><name val="Arial"/></font><font><b/><sz val="12"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>` },
    { name: 'xl/worksheets/sheet1.xml', data: `${XML}<worksheet xmlns="${MAIN}"><cols><col min="1" max="1" width="22" customWidth="1"/><col min="2" max="2" width="34" customWidth="1"/><col min="3" max="5" width="13" customWidth="1"/><col min="6" max="6" width="32" customWidth="1"/></cols><sheetData>${rows.join('')}</sheetData></worksheet>` },
  ])
}
