// Dựng 2 PDF hướng dẫn: docs/pdf/Huong-dan-Cai-dat.pdf và docs/pdf/Huong-dan-Su-dung.pdf. Từ 26/12/2026 PDF lấy thẳng từ docs/HUONG-DAN-CAI-DAT.md và
// docs/HUONG-DAN-SU-DUNG.md (md-html.mjs đổi sang HTML): chỉ sửa .md rồi chạy lại file này. Riêng khung ghi tay ở trang đầu nằm ở <tên>/00-bia.html.
// Chạy từ thư mục gốc repo: node docs/pdf/_nguon/build.mjs [cai-dat|su-dung]   (không ghi thì dựng cả 2)
// Cần Playwright (npx playwright) và Microsoft Edge. Đường dẫn Playwright: biến PLAYWRIGHT, không có thì require('playwright').
// Font Be Vietnam Pro lấy từ node_modules của repo (npm ci trước).
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { mdToPages } from './md-html.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../../..')
const BAN = '26/12/2026'
/** Phần in được của tờ A4 (mm) và mức thu nhỏ tối đa khi 1 trang hơi dài. */
const PAGE = { width: 184, height: 268, minZoom: 0.82 }
const DOCS = {
  'cai-dat': { md: 'HUONG-DAN-CAI-DAT.md', pdf: 'Huong-dan-Cai-dat.pdf', title: 'Hướng dẫn cài đặt Live Nhà Thờ' },
  'su-dung': { md: 'HUONG-DAN-SU-DUNG.md', pdf: 'Huong-dan-Su-dung.pdf', title: 'Hướng dẫn sử dụng Live Nhà Thờ' },
}

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright')

const fontLinks = [400, 600, 700, 800]
  .map((w) => `<link rel="stylesheet" href="${pathToFileURL(join(ROOT, `node_modules/@fontsource/be-vietnam-pro/${w}.css`)).href}">`)
  .join('\n')

function buildHtml(name) {
  const doc = DOCS[name]
  const pages = mdToPages(readFileSync(join(ROOT, 'docs', doc.md), 'utf8'))
  // Câu chỉ sang bản PDF chỉ cần ở bản đọc trên GitHub.
  pages[0] = pages[0].replace(/ Bản in có ảnh: <a [^>]*>PDF<\/a>\./, '')
  pages[0] += readFileSync(join(HERE, name, '00-bia.html'), 'utf8')
  // Ảnh: đường dẫn trong .md tính từ docs/, file HTML nằm ở docs/pdf/_nguon/. Link sang file kia trên giấy không bấm được: chỉ giữ chữ.
  const body = pages
    .map((html) => `<section>${html}</section>`)
    .join('\n')
    .replaceAll('src="pdf/_nguon/', 'src="')
    .replace(/<a href="(?!https?:|#)[^"]*">(.*?)<\/a>/g, '$1')
  return `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><title>${doc.title}</title>
${fontLinks}
<link rel="stylesheet" href="style.css">
</head><body class="${name}">
${body}
</body></html>`
}

const footer = (title) => `<div style="width:100%;font-size:8px;color:#78716c;padding:0 13mm;display:flex;justify-content:space-between;font-family:'Segoe UI',sans-serif">
<span>${title} · bản ${BAN}</span><span>Trang <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`

/** Chạy trong trang: thu nhỏ trang nào hơi dài cho vừa 1 tờ, rồi ghi số trang vào mục lục ở trang đầu. Trả về số đo để in ra. */
function layout({ height, minZoom }) {
  const mm = 96 / 25.4
  const sections = [...document.querySelectorAll('section')]
  const pageOf = (href) => sections.findIndex((s) => s.querySelector(`[id="${CSS.escape(decodeURIComponent(href.slice(1)))}"]`)) + 1
  for (const row of sections[0].querySelectorAll('tbody tr, thead tr')) {
    const link = row.querySelector('a[href^="#"]')
    if (link) row.insertAdjacentHTML('beforeend', `<td class="so-trang">${pageOf(link.getAttribute('href'))}</td>`)
    else row.insertAdjacentHTML('beforeend', '<th class="so-trang">Trang</th>')
  }
  for (const link of sections[0].querySelectorAll('ul a[href^="#"]')) link.closest('li').insertAdjacentHTML('beforeend', `<b class="so-trang">${pageOf(link.getAttribute('href'))}</b>`)
  return sections.map((s, i) => {
    const tall = s.getBoundingClientRect().height / mm
    const zoom = Math.min(1, height / tall)
    if (zoom < 1) s.style.zoom = String(Math.floor(zoom * 100) / 100)
    return `${Math.round(tall)}${zoom < minZoom ? ' QUÁ DÀI' : zoom < 1 ? `→${s.style.zoom}` : ''}`
  })
}

async function buildDoc(browser, name) {
  const htmlFile = join(HERE, `_${name}.html`)
  writeFileSync(htmlFile, buildHtml(name))
  const page = await browser.newPage()
  try {
    await page.setViewportSize({ width: Math.round((PAGE.width * 96) / 25.4), height: 1000 })
    await page.emulateMedia({ media: 'print' })
    await page.goto(pathToFileURL(htmlFile).href, { waitUntil: 'load' })
    await page.evaluate(async () => { await document.fonts.ready })
    const sizes = await page.evaluate(layout, PAGE)
    const long = sizes.flatMap((size, i) => (size.includes('QUÁ DÀI') ? [i + 1] : []))
    if (long.length) throw new Error(`${name}: trang ${long.join(', ')} dài quá 1 tờ giấy, thêm dòng <!-- trang --> trong file .md. Cao mm: ${sizes.join(' ')}`)
    const out = resolve(HERE, '..', DOCS[name].pdf)
    await page.pdf({
      path: out,
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: footer(DOCS[name].title),
      margin: { top: '12mm', bottom: '15mm', left: '13mm', right: '13mm' },
      outline: true,
      tagged: true,
    })
    console.log(`Đã dựng ${out} (${sizes.length} trang, cao mm: ${sizes.join(' ')})`)
  } finally {
    await page.close()
    if (!process.env.GIU_HTML) rmSync(htmlFile)
  }
}

const names = process.argv[2] ? [process.argv[2]] : Object.keys(DOCS)
const browser = await chromium.launch({ channel: 'msedge' })
try {
  for (const n of names) await buildDoc(browser, n)
} finally {
  await browser.close()
}
