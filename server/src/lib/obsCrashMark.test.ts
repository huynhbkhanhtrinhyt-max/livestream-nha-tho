import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { clearObsCrashMarks, obsSentinelDir } from './obsCrashMark'

let dir = ''
beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'obs-sentinel-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('clearObsCrashMarks', () => {
  it('chỉ xoá file rỗng run_…, giữ mọi file khác', () => {
    writeFileSync(path.join(dir, 'run_a'), '')
    writeFileSync(path.join(dir, 'run_b'), '')
    writeFileSync(path.join(dir, 'run_co-noi-dung'), 'x')
    writeFileSync(path.join(dir, 'khac'), '')
    expect(clearObsCrashMarks(dir)).toBe(2)
    expect(readdirSync(dir).sort()).toEqual(['khac', 'run_co-noi-dung'])
  })

  it('không có thư mục (OBS cũ) → không lỗi', () => {
    expect(clearObsCrashMarks(path.join(dir, 'khong-co'))).toBe(0)
  })

  it('đúng chỗ OBS để dấu', () => {
    expect(obsSentinelDir('C:\\Users\\a\\AppData\\Roaming')).toBe(path.join('C:\\Users\\a\\AppData\\Roaming', 'obs-studio', '.sentinel'))
  })
})
