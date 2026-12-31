// Đo giật / nháy khi đổi bài trên hệ thống đang chạy ở máy dev (Daniel chốt 31/12: sửa gì đụng tới hình là phải đo lại, cả lúc chưa mở OBS lẫn đang phát).
// Dùng: node scripts/do-giat.mjs <man-chieu|live> <powerpoint|freeshow|tron> <thư mục kết quả> [số lần đổi]
//   man-chieu: quay thẳng màn hình máy chiếu (chưa mở OBS, hoặc OBS mở mà chưa phát). live: thu đúng luồng TV nhận (phải đang phát).
// Chỉ bấm chiếu bài như người vận hành; không bật / tắt phát, không đụng Facebook / YouTube.
// Ra: 1 dòng mỗi lần đổi + dải ảnh lần-<n>.png. "cắt" = hình nhảy hẳn trong 1 khung thay vì mờ dần; "loé" = hiện hình lạ rồi quay lại; "đen" = khung đen.
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { analyse } from './lib/do-giat-tinh.mjs'

const BASE = process.env.LIVE_URL ?? 'http://127.0.0.1'
const WIDTH = 240
const HEIGHT = 136
const FRAME = WIDTH * HEIGHT * 3
const GAP_MS = 4_000
const [where = 'man-chieu', what = 'tron', outDir = '', count = '6'] = process.argv.slice(2)
if (!outDir) throw new Error('Thiếu thư mục kết quả')
mkdirSync(outDir, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

let token = ''
async function api(method, url, body) {
  const response = await fetch(`${BASE}/api${url}`, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) })
  const text = await response.text()
  if (!response.ok) throw new Error(`${method} ${url}: ${response.status} ${text}`)
  return text ? JSON.parse(text) : null
}

/** Các lần bấm: mỗi lần 1 bài khác bài trước. */
async function plan() {
  const list = async (app) => {
    const { shows } = await api('GET', `/lyrics/deck?app=${app}&show=`)
    return shows.map(({ id, name }) => ({ app, showId: id, name }))
  }
  const slides = what === 'freeshow' ? [] : await list('powerpoint')
  const songs = what === 'powerpoint' ? [] : await list('freeshow')
  return Array.from({ length: Number(count) + 1 }, (_, i) => {
    if (what === 'tron') return i % 2 === 0 ? slides[(i / 2) % slides.length] : songs[((i - 1) / 2) % songs.length]
    const all = what === 'powerpoint' ? slides : songs
    return all[i % all.length]
  })
}

function capture() {
  const live = path.join(outDir, 'live.mkv')
  const raw = path.join(outDir, 'hinh.raw')
  const scale = `scale=${WIDTH}:${HEIGHT}:flags=area,format=rgb24`
  const fps = 60
  const args =
    where === 'live'
      ? ['-rtsp_transport', 'tcp', '-i', 'rtsp://127.0.0.1:8554/live', '-an', '-c', 'copy', '-y', live]
      : ['-filter_complex', `ddagrab=output_idx=${process.env.MAN_HINH ?? 1}:framerate=${fps}:draw_mouse=0,hwdownload,format=bgra,${scale}`, '-f', 'rawvideo', '-y', raw]
  const child = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'info', '-stats_period', '0.1', ...args], { stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true })
  let log = ''
  const started = new Promise((resolve, reject) => {
    child.stderr.on('data', (chunk) => {
      log += chunk
      const seconds = /time=(\d+):(\d+):([\d.]+)/.exec(chunk)
      if (seconds) resolve(Date.now() - (Number(seconds[1]) * 3600 + Number(seconds[2]) * 60 + Number(seconds[3])) * 1000)
    })
    child.on('exit', () => reject(new Error(`ffmpeg không quay được:\n${log.slice(-1500)}`)))
  })
  const stop = () =>
    new Promise((resolve) => {
      child.removeAllListeners('exit')
      child.on('exit', resolve)
      child.stdin.write('q')
    })
  return { started, stop, live, raw, scale, fps }
}

const run = (command, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true })
    const parts = []
    child.stdout.on('data', (part) => parts.push(part))
    child.on('exit', (code) => (code === 0 ? resolve(Buffer.concat(parts)) : reject(new Error(`${command} lỗi ${code}`))))
  })

/** Từng khung + thời điểm (ms từ khung đầu). Luồng live lấy đúng giờ ghi trong luồng: khung bị bỏ thì thấy khoảng hở. */
async function readFrames({ live, raw, scale, fps }) {
  if (where !== 'live') {
    const data = readFileSync(raw)
    return Array.from({ length: Math.floor(data.length / FRAME) }, (_, i) => ({ at: (i * 1000) / fps, pixels: data.subarray(i * FRAME, (i + 1) * FRAME) }))
  }
  await run('ffmpeg', ['-v', 'error', '-i', live, '-vf', scale, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-y', raw])
  const times = (await run('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'frame=pts_time', '-of', 'csv=p=0', live])).toString().split(/\s+/).map(parseFloat).filter(Number.isFinite)
  const data = readFileSync(raw)
  return times.slice(0, Math.floor(data.length / FRAME)).map((time, i) => ({ at: (time - times[0]) * 1000, pixels: data.subarray(i * FRAME, (i + 1) * FRAME) }))
}

const { token: given } = await api('POST', '/control/login', { deviceName: 'Đo giật' })
token = given
try {
  const shows = await plan()
  if (shows.some((show) => !show)) throw new Error('Chưa đủ bài để đo')
  await api('POST', '/lyrics/deck/show', { app: shows[0].app, showId: shows[0].showId, index: 0 })
  await sleep(GAP_MS)
  const camera = capture()
  const zero = await camera.started
  await sleep(1_500)
  const clicks = []
  for (const show of shows.slice(1)) {
    const at = Date.now()
    await api('POST', '/lyrics/deck/show', { app: show.app, showId: show.showId, index: 0 })
    clicks.push({ at, took: Date.now() - at, show })
    await sleep(Math.max(0, GAP_MS - (Date.now() - at)))
  }
  await camera.stop()
  const stopped = Date.now()
  const frames = await readFrames(camera)
  // Luồng live: lúc bắt đầu thu không biết chắc (chờ khung chính), nên canh theo khung cuối.
  const start = where === 'live' ? stopped - frames.at(-1).at : zero
  const rows = clicks.map(({ at, took, show }, i) => ({ i: i + 1, from: shows[i], to: show, took, ...analyse(frames, at - start) }))
  for (const row of rows) {
    const strip = path.join(outDir, `lan-${row.i}.png`)
    writeFileSync(`${strip}.raw`, Buffer.concat(row.strip))
    await run('ffmpeg', ['-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${WIDTH}x${HEIGHT}`, '-i', `${strip}.raw`, '-frames:v', '1', '-vf', `tile=8x${Math.ceil(row.strip.length / 8)}:padding=4:color=red`, '-y', strip])
    rmSync(`${strip}.raw`)
    console.log(`${row.i}. ${row.from.app} → ${row.to.app} · ${row.bad ? 'GIẬT' : 'êm'} · cắt ${row.cut}% · loé ${row.flashes} · đen ${row.black} · khựng ${row.stall} ms · hở ${row.gap} ms · máy chủ ${row.took} ms · đổi từ ${row.start} tới ${row.end} ms · "${row.to.name}"`)
  }
  console.log(`Kết quả: ${rows.filter((row) => row.bad).length}/${rows.length} lần bị giật (${where}, ${what})`)
  rmSync(camera.raw)
} finally {
  await api('POST', '/control/logout').catch(() => {})
}
