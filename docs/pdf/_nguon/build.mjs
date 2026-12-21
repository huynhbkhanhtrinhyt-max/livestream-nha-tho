// Dựng 2 PDF hướng dẫn có ảnh: docs/pdf/Huong-dan-Cai-dat.pdf và docs/pdf/Huong-dan-Su-dung.pdf.
// Nội dung theo docs/HUONG-DAN-CAI-DAT.md và docs/HUONG-DAN-SU-DUNG.md (sửa .md thì sửa cả file phần ở đây).
// Chạy từ thư mục gốc repo: node docs/pdf/_nguon/build.mjs [cai-dat|su-dung]   (không ghi thì dựng cả 2)
// Cần Playwright (npx playwright) và Microsoft Edge. Đường dẫn Playwright: biến PLAYWRIGHT, không có thì require('playwright').
// Font Be Vietnam Pro lấy từ node_modules của repo (npm ci trước).
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../../..')
const BAN = '22/12/2026'
const DOCS = {
  'cai-dat': { parts: ['00-bia', '1-2', '3-obs', '4-6', '7-khac'], pdf: 'Huong-dan-Cai-dat.pdf', title: 'Hướng dẫn cài đặt Live Nhà Thờ' },
  'su-dung': { parts: ['00-bia', '1-3', '4-7'], pdf: 'Huong-dan-Su-dung.pdf', title: 'Hướng dẫn sử dụng Live Nhà Thờ' },
}

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright')

const fontLinks = [400, 600, 700, 800]
  .map((w) => `<link rel="stylesheet" href="${pathToFileURL(join(ROOT, `node_modules/@fontsource/be-vietnam-pro/${w}.css`)).href}">`)
  .join('\n')

function buildHtml(name) {
  const doc = DOCS[name]
  const body = doc.parts.map((p) => readFileSync(join(HERE, name, `${p}.html`), 'utf8')).join('\n').replaceAll('{{BAN}}', BAN)
  return `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8">
<title>${doc.title}</title>
${fontLinks}
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="tach.css">
</head><body>
${body}
</body></html>`
}

const footer = (title) => `<div style="width:100%;font-size:8px;color:#78716c;padding:0 14mm;display:flex;justify-content:space-between;font-family:'Segoe UI',sans-serif">
<span>${title} · bản ${BAN}</span><span>Trang <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`

async function buildDoc(browser, name) {
  const htmlFile = join(HERE, `_${name}.html`)
  writeFileSync(htmlFile, buildHtml(name))
  const page = await browser.newPage()
  await page.goto(pathToFileURL(htmlFile).href, { waitUntil: 'load' })
  await page.evaluate(async () => { await document.fonts.ready })
  const out = resolve(HERE, '..', DOCS[name].pdf)
  await page.pdf({
    path: out,
    format: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: footer(DOCS[name].title),
    margin: { top: '13mm', bottom: '15mm', left: '14mm', right: '14mm' },
    outline: true,
    tagged: true,
  })
  await page.close()
  if (!process.env.GIU_HTML) rmSync(htmlFile)
  console.log('Đã dựng', out)
}

const names = process.argv[2] ? [process.argv[2]] : Object.keys(DOCS)
const browser = await chromium.launch({ channel: 'msedge' })
try {
  for (const n of names) await buildDoc(browser, n)
} finally {
  await browser.close()
}
