// Dựng ảnh slide mẫu cho test "Lời tự động" qua dây HDMI. Chạy tay khi sửa slides.json (cần Microsoft Edge):
//   npx tsx server/src/lib/__fixtures__/hdmi-slides/buildSlides.ts
// Mỗi slide ra 2 ảnh, giống 2 ảnh hdmiOcr.ts xin OBS (GetSourceScreenshot):
//   <id>.png  1600×900: ảnh lớn đưa đi đọc chữ (bỏ khi "ocr": false, vd khung hình phụ của nền video)
//   <id>.bmp  64×36:    ảnh nhỏ mỗi 0,5 giây để biết đổi slide, lấy mẫu như OBS thu nhỏ (imageTools.sampleSmall)
// Chữ: Kinh Thánh bản 1925 (hết bản quyền) và câu tự viết. Nền vẽ bằng CSS, không dùng ảnh trên mạng (repo công khai).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { SLIDES, SLIDES_DIR, type FixtureSlide } from './hdmiSlides'
import { decodePng, encodeBmp, encodePng, sampleSmall } from './imageTools'

const W = 1600
const H = 900
const SMALL_W = 64
const SMALL_H = 36

interface Style {
  bg: string | ((frame: number) => string)
  font: string
  /** Cỡ chữ (px, khung 1600×900; PowerPoint 40pt ≈ 67px). */
  size: number
  weight: number
  color: string
  extra?: string
  /** Dòng đầu (tên chương trình trên bìa). */
  lead?: string
}

const OUTLINE = '-webkit-text-stroke:3px #000;paint-order:stroke fill;text-shadow:3px 3px 8px #000'
const STYLES: Record<string, Style> = {
  // PowerPoint: chữ trắng đậm nền xanh đậm; chữ đen nền trắng; Kinh Thánh chữ Times; chữ có bóng trên nền ảnh nhiều màu.
  'ppt-xanh': { bg: 'linear-gradient(135deg,#0b2a5b,#1d4e89)', font: 'Calibri,Arial', size: 64, weight: 700, color: '#fff' },
  'ppt-trang': { bg: '#fff', font: 'Arial', size: 56, weight: 400, color: '#111' },
  'ppt-kinh-thanh': { bg: 'radial-gradient(circle at 30% 20%,#4a3618,#120c05 70%)', font: '"Times New Roman"', size: 54, weight: 400, color: '#f7f1e1' },
  'ppt-anh': {
    bg: 'radial-gradient(circle at 20% 30%,rgba(255,200,120,.9),transparent 40%),radial-gradient(circle at 80% 70%,rgba(80,160,255,.8),transparent 45%),linear-gradient(160deg,#2c5f2d,#97bc62 60%,#f2c14e)',
    font: '"Segoe UI",Arial',
    size: 60,
    weight: 700,
    color: '#fff',
    extra: 'text-shadow:2px 2px 6px #000',
  },
  'ppt-bia': { bg: 'linear-gradient(180deg,#7a0f0f,#2b0505)', font: '"Segoe UI",Arial', size: 44, weight: 600, color: '#fff', lead: 'font-size:62px;font-weight:800;color:#ffd56b' },
  // FreeShow: chữ trắng đậm có viền + bóng; nền đen, nền tím, nền "video" (khung hình 0..3 trôi dần).
  'fs-den': { bg: '#000', font: '"Arial Black",Arial', size: 72, weight: 900, color: '#fff', extra: OUTLINE },
  'fs-tim': { bg: 'linear-gradient(135deg,#2a0845,#6441a5)', font: 'Arial', size: 64, weight: 700, color: '#fff', extra: 'text-shadow:3px 3px 8px #000' },
  'fs-video': {
    bg: (t) =>
      `radial-gradient(circle at ${20 + 3 * t}% ${40 - 2 * t}%,rgba(255,140,0,.55),transparent 35%),` +
      `radial-gradient(circle at ${75 - 3 * t}% ${30 + 2 * t}%,rgba(0,180,255,.5),transparent 40%),` +
      `radial-gradient(circle at ${50 + 2 * t}% ${85 - 3 * t}%,rgba(255,0,120,.45),transparent 35%),` +
      `linear-gradient(${120 + 5 * t}deg,#1a1a40,#3b1a4a)`,
    font: 'Arial',
    size: 58,
    weight: 700,
    color: '#fff',
    extra: OUTLINE.replace('3px #000;', '2px #000;'),
  },
  // Card thu HDMI kém: chữ xám nhạt trên nền xám xanh (tương phản thấp).
  xam: { bg: '#5b6b82', font: 'Calibri,Arial', size: 60, weight: 400, color: '#b9c2cf' },
}

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')

function html(slide: FixtureSlide): string {
  const style = STYLES[slide.style]
  if (!style) throw new Error(`Không có kiểu ${slide.style}`)
  const bg = typeof style.bg === 'function' ? style.bg(slide.frame ?? 0) : style.bg
  const lines = slide.lines.map((line, i) => `<div class="l${i === 0 && style.lead ? ' lead' : ''}">${escapeHtml(line)}</div>`)
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
body{background:${bg};${slide.blur ? `filter:blur(${slide.blur}px)` : ''}}
.s{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.l{white-space:nowrap;font-family:${style.font};font-size:${slide.size ?? style.size}px;font-weight:${style.weight};line-height:1.3;color:${style.color};${style.extra ?? ''}}
.lead{${style.lead ?? ''}}
</style></head><body><div class="s">${lines.join('')}</div></body></html>`
}

const edge = ['ProgramFiles(x86)', 'ProgramFiles']
  .map((key) => process.env[key])
  .filter((root): root is string => Boolean(root))
  .map((root) => path.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'))
  .find(existsSync)
if (!edge) throw new Error('Không thấy Microsoft Edge (msedge.exe)')

const work = mkdtempSync(path.join(os.tmpdir(), 'hdmi-slides-'))
try {
  for (const slide of SLIDES) {
    const page = path.join(work, `${slide.id}.html`)
    const shot = path.join(work, `${slide.id}.png`)
    writeFileSync(page, html(slide))
    const args = ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${path.join(work, 'profile')}`]
    execFileSync(edge, [...args, `--window-size=${W},${H}`, `--screenshot=${shot}`, pathToFileURL(page).href], { stdio: 'ignore' })
    const image = decodePng(readFileSync(shot))
    if (image.width !== W || image.height !== H) throw new Error(`${slide.id}: ảnh ${image.width}×${image.height}`)
    writeFileSync(path.join(SLIDES_DIR, `${slide.id}.bmp`), encodeBmp(sampleSmall(image, SMALL_W, SMALL_H), SMALL_W, SMALL_H))
    if (slide.ocr !== false) writeFileSync(path.join(SLIDES_DIR, `${slide.id}.png`), encodePng(image))
    console.log(`Đã dựng ${slide.id}`)
  }
} finally {
  rmSync(work, { recursive: true, force: true })
}
