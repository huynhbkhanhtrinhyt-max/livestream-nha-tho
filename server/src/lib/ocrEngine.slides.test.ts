// Lời tự động qua dây HDMI, đọc chữ thật (tesseract tiếng Việt) trên ảnh slide mẫu kiểu PowerPoint / FreeShow
// (__fixtures__/hdmi-slides): chữ đọc ra → hdmiService.receiveOcrText → routedDisplay, đúng đường đi lúc chạy thật.
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PROJECTOR_SETTINGS, classifySlide, parseTitle, splitLyricLines, type OverlayDisplay } from '../../../shared/protocol'
import { createHdmiService } from '../services/hdmiService'
import { routedDisplay } from '../services/projectors/projectorDisplay'
import { createProjectorStore } from '../services/projectors/projectorStore'
import { SLIDES, similarity, slidePlanes, slideText } from './__fixtures__/hdmi-slides/hdmiSlides'
import { createOcrEngine, readSlideText, type OcrEngine } from './ocrEngine'

const OCR_SLIDES = SLIDES.filter((slide) => slide.ocr !== false)
const read = new Map<string, string>()
let engine: OcrEngine

beforeAll(async () => {
  engine = createOcrEngine(path.join(os.tmpdir(), 'livestream-ocr-test'))
  for (const slide of OCR_SLIDES) read.set(slide.id, await readSlideText(engine, slidePlanes(slide.id)))
}, 180_000)

afterAll(async () => {
  await engine.close()
})

const textOf = (id: string) => read.get(id) ?? ''

/** Lớp "Lời bài hát" vẽ gì khi hdmiOcr báo chữ này (HDMI + Lời tự động + cách đọc chữ). */
async function displayFor(text: string): Promise<OverlayDisplay | null> {
  const request = vi.fn(async (type: string) => {
    if (type === 'GetInputList') return { inputs: [{ inputName: 'Video Capture Device', inputKind: 'dshow_input' }] }
    if (type === 'GetVideoSettings') return { baseWidth: 1920, baseHeight: 1080 }
    throw new Error(type)
  })
  const hdmi = createHdmiService({
    store: createProjectorStore(),
    request,
    layers: { exists: async () => false, remove: async () => {}, apply: async () => {} },
    ocr: { start: () => {}, stop: () => {} },
    getScenes: () => ['Cảnh chính'],
    onRoute: () => {},
    onChange: () => {},
    now: () => 0,
  })
  await hdmi.refreshObs()
  await hdmi.setSource('hdmi')
  await hdmi.update({ inputName: 'Video Capture Device', mode: 'lyrics', lyricsMethod: 'ocr' })
  hdmi.receiveOcrText(text)
  return routedDisplay(hdmi.route(), null, DEFAULT_PROJECTOR_SETTINGS, false, 1).display
}

describe('đọc chữ slide mẫu: đúng ≥ 90% ký tự, giữ đúng số dòng', () => {
  for (const slide of OCR_SLIDES) {
    it(slide.id, () => {
      const text = textOf(slide.id)
      expect(similarity(text, slideText(slide)), text).toBeGreaterThanOrEqual(0.9)
      expect(splitLyricLines(text)).toHaveLength(slide.lines.length)
    })
  }
})

describe('chữ đọc được → loại slide (như máy trình chiếu PowerPoint, vì qua HDMI không biết phần mềm nào)', () => {
  for (const slide of OCR_SLIDES) {
    it(`${slide.id}: ${slide.kind}`, () => {
      expect(classifySlide(textOf(slide.id), { app: 'powerpoint' })).toBe(slide.kind)
      if (slide.title) expect(parseTitle(textOf(slide.id)).title).toBe(slide.title)
    })
  }
})

describe('chữ đọc được → lớp Lời bài hát trên live', () => {
  it('slide lời 2–4 dòng: dải tối đa 2 dòng, không mất chữ nào', async () => {
    for (const slide of OCR_SLIDES.filter((s) => s.kind === 'lyrics')) {
      const display = await displayFor(textOf(slide.id))
      if (display?.kind !== 'lyrics') throw new Error(`${slide.id}: không ra dải lời`)
      expect(display.lines.length, slide.id).toBe(Math.min(2, slide.lines.length))
      expect(display.lines.join(' '), slide.id).toBe(splitLyricLines(textOf(slide.id)).join(' '))
    }
  })

  it('slide tựa đề: hiện tên bài; bìa chương trình, "Cầu Nguyện", câu hỏi, slide trống: không hiện gì', async () => {
    expect(await displayFor(textOf('ppt-tua-de'))).toEqual({ kind: 'title', title: 'Ánh Sao Soi Lối', subtitle: 'Trình bày: Ban Hát Thanh Niên' })
    expect(await displayFor(textOf('fs-tua-de-in-hoa'))).toMatchObject({ kind: 'title', title: 'TÔN VINH CHÚA' })
    for (const id of ['ppt-bia', 'ppt-cau-nguyen', 'ppt-cau-hoi', 'fs-trong']) expect(await displayFor(textOf(id)), id).toBeNull()
  })
})
