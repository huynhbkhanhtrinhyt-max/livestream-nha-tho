// Các script Windows chứa C# (Add-Type) phải nạp được thật. Nạp lỗi thì script tự bỏ qua cho khỏi sập giữa buổi, nên không ai thấy: 29/12 tấm che đổi bài hỏng như vậy.
import { execFile } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'
import { ROOT_DIR } from '../config'

const LIB = path.join(ROOT_DIR, 'scripts', 'lib')
const FILES = ['man-hinh-chieu', 'man-che', 'cho-freeshow', 'doi-man-hinh', 'cua-so-may-chieu', 'guong-obs', 'cua-so-dieu-khien']
const CLASSES = ['LiveProjector', 'LiveCover', 'LiveFreeshow', 'LiveScreens', 'LiveBackdrop', 'LiveMirror', 'LiveRescue']

describe.runIf(process.platform === 'win32')('script Windows', () => {
  it('mọi lớp C# của phần máy chiếu nạp được', async () => {
    const load = FILES.map((file) => `. '${path.join(LIB, `${file}.ps1`)}'`).join('; ')
    const check = CLASSES.map((name) => `if ('${name}' -as [type]) { '${name}' }`).join('; ')
    const { stdout } = await promisify(execFile)('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', `${load}; ${check}`], { windowsHide: true })
    expect(stdout.trim().split(/\r?\n/)).toEqual(CLASSES)
  }, 30_000)
})
