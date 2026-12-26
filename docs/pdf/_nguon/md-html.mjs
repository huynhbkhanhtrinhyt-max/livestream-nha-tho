// Đổi file hướng dẫn .md sang HTML để in PDF (build.mjs gọi). Chỉ hiểu đúng những kiểu viết đang dùng trong 2 file hướng dẫn:
// tiêu đề # ## ###, bước đánh số, gạch đầu dòng lồng trong bước, bảng, câu nhắc >, chữ đậm, `mã`, link, ảnh <img>, và dòng <!-- trang --> để sang
// trang mới (GitHub không hiện dòng này). Trong bước: gạch đầu dòng bắt đầu bằng ✓ thành khung xanh, ✗ thành khung vàng; ảnh hẹp nằm bên phải chữ.

/** Tên neo như GitHub đặt cho tiêu đề. */
export const slug = (text) => text.trim().toLowerCase().replace(/[`*]/g, '').replace(/[^\p{L}\p{N}_\- ]/gu, '').replaceAll(' ', '-')

const inline = (text) =>
  text
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')

const image = (line) => {
  const width = Number(/width="(\d+)"/.exec(line)?.[1] ?? 600)
  return { wide: width > 330, html: `<figure style="--rong:${width}px">${line.replace(/ width="\d+"/, '')}</figure>` }
}

const table = (rows) => {
  const cells = (row) => row.trim().replace(/^\||\|$/g, '').split('|').map((cell) => inline(cell.trim()))
  const [head, , ...body] = rows.map(cells)
  return `<table class="cot-${head.length}"><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`
}

/** Phần chữ dưới một bước (đã bỏ khoảng thụt đầu dòng) hoặc cả trang. */
function blocks(lines) {
  const out = []
  for (let i = 0; i < lines.length; ) {
    const line = lines[i]
    if (!line.trim()) i++
    else if (/^#{1,3} /.test(line)) {
      const [, marks, text] = /^(#+) (.+)$/.exec(line)
      const chip = marks.length === 2 && /^(Việc \d|[AB]\d)\. (.+)$/.exec(text)
      out.push(`<h${marks.length} id="${slug(text)}">${chip ? `<span class="the">${chip[1]}</span>${inline(chip[2])}` : inline(text)}</h${marks.length}>`)
      i++
    } else if (/^\s*<img /.test(line)) out.push(image(lines[i++].trim()))
    else if (line.startsWith('|')) {
      const rows = []
      while (lines[i]?.startsWith('|')) rows.push(lines[i++])
      out.push(table(rows))
    } else if (line.startsWith('> ')) out.push(`<p class="nho">${inline(lines[i++].slice(2))}</p>`)
    else if (line.startsWith('<div')) {
      const html = []
      while (!lines[i].startsWith('</div>')) html.push(lines[i++])
      out.push([...html, lines[i++]].join('\n').replace(/ width="(\d+)"/g, ' style="width:$1px"'))
    } else if (/^\d+\. |^- /.test(line)) {
      const numbered = /^\d/.test(line)
      const items = []
      while (i < lines.length && (numbered ? /^\d+\. / : /^- /).test(lines[i])) {
        const indent = /^(\d+\. |- )/.exec(lines[i])[0].length
        const item = [lines[i++].slice(indent)]
        while (i < lines.length && (!lines[i].trim() || lines[i].startsWith(' '))) item.push(lines[i++].replace(new RegExp(`^ {1,${indent}}`), ''))
        items.push(item)
      }
      out.push(numbered ? steps(items) : bullets(items))
    } else out.push(`<p>${inline(lines[i++])}</p>`)
  }
  return out
}

const html = (list) => list.map((x) => x.html ?? x).join('\n')

const steps = (items) =>
  `<ol>${items
    .map((item) => {
      const parts = blocks(item)
      const narrow = parts.filter((x) => x.html && !x.wide)
      if (narrow.length !== 1) return `<li><div>${html(parts)}</div></li>`
      return `<li><div class="ben"><div>${html(parts.filter((x) => x !== narrow[0]))}</div>${narrow[0].html}</div></li>`
    })
    .join('\n')}</ol>`

const bullets = (items) =>
  `<ul>${items
    .map((item) => {
      const text = html(blocks(item)).replace(/^<p>|<\/p>$/g, '')
      const mark = text[0]
      const kind = mark === '✓' ? ' class="dung"' : mark === '✗' ? ' class="sai"' : ''
      return `<li${kind}>${kind ? `<i>${mark}</i><span>${text.slice(1).trim()}</span>` : text}</li>`
    })
    .join('\n')}</ul>`

/** Mỗi phần giữa 2 dòng <!-- trang --> là 1 trang giấy. */
export const mdToPages = (md) =>
  md
    .replaceAll('\r\n', '\n')
    .split(/^<!-- trang -->$/m)
    .map((page) => html(blocks(page.split('\n'))))
