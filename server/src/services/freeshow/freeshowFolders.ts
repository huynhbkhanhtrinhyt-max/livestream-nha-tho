// FreeShow để dữ liệu ở đâu (đọc từ bản 1.6.8): config.json có `dataPath`; bài hát luôn ở <dataPath>\Shows, ảnh / video ở Media, âm thanh ở Audio, cộng các thư
// mục người dùng tự thêm trong FreeShow (settings.json). Bỏ Pictures, Videos, Music có sẵn của Windows để ảnh riêng không hiện lên máy khác (Daniel chốt 29/12).
import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { log } from '../../lib/log'
import { ServiceError } from '../../lib/serviceError'

const configSchema = z.looseObject({ dataPath: z.string().default('') })
const folderListSchema = z.record(z.string(), z.object({ path: z.string().default(''), default: z.boolean().optional() })).catch({})
const settingsSchema = z.looseObject({ mediaFolders: folderListSchema.default({}), audioFolders: folderListSchema.default({}) })
/** Phần phải có để FreeShow mở ở chỗ mới vẫn đủ bài hát, mẫu, chương trình. Media và Audio thì bài hát trỏ thẳng tới chỗ cũ, khỏi chép. */
const COPIED = ['Config', 'Bibles', 'Shows']

export interface FreeshowFoldersDeps {
  /** %APPDATA%\freeshow */
  appDir: string
  /** Đóng FreeShow (nếu đang mở), làm việc này rồi mở lại (freeshowSetup). */
  whileClosed: (task: () => Promise<void>) => Promise<void>
}

export function createFreeshowFolders({ appDir, whileClosed }: FreeshowFoldersDeps) {
  const configFile = path.join(appDir, 'config.json')
  const read = async <T>(file: string, schema: z.ZodType<T>): Promise<T | null> => {
    try {
      return schema.parse(JSON.parse(await readFile(file, 'utf8')))
    } catch {
      return null // chưa cài hoặc chưa mở FreeShow lần nào
    }
  }
  const dataPath = async () => (await read(configFile, configSchema))?.dataPath || null

  async function from(own: string, list: 'mediaFolders' | 'audioFolders'): Promise<string[]> {
    const data = await dataPath()
    if (!data) return []
    const added = Object.values((await read(path.join(appDir, 'settings.json'), settingsSchema))?.[list] ?? {})
    const places = [path.join(data, own), ...added.filter((folder) => folder.path && !folder.default).map((folder) => folder.path)]
    return [...new Map(places.map((dir) => [dir.toLowerCase(), dir])).values()]
  }

  return {
    async shows(): Promise<string[]> {
      const data = await dataPath()
      return data ? [path.join(data, 'Shows')] : []
    },
    backgrounds: () => from('Media', 'mediaFolders'),
    audio: () => from('Audio', 'audioFolders'),

    /**
     * Đổi chỗ để bài hát = đổi cả thư mục dữ liệu của FreeShow. Chép sang, không ghi đè file đã có ở chỗ mới; bản cũ giữ nguyên. Người dùng chọn đúng thư
     * mục đang chứa file .show thì gom các file đó vào Shows.
     */
    async moveShows(dir: string): Promise<void> {
      const data = await dataPath()
      if (!data) throw new ServiceError('not-ready', 'Chưa thấy FreeShow trên máy chính. Mở FreeShow lên 1 lần rồi bấm lại.')
      const target = path.basename(dir).toLowerCase() === 'shows' ? path.dirname(dir) : dir
      if (path.resolve(target).toLowerCase() === path.resolve(data).toLowerCase()) return
      await whileClosed(async () => {
        const shows = path.join(target, 'Shows')
        await mkdir(shows, { recursive: true })
        for (const name of COPIED) await cp(path.join(data, name), path.join(target, name), { recursive: true, force: false, errorOnExist: false }).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== 'ENOENT') throw error
        })
        for (const name of await readdir(target)) if (name.endsWith('.show')) await cp(path.join(target, name), path.join(shows, name), { force: false, errorOnExist: false })
        const config = JSON.parse(await readFile(configFile, 'utf8')) as Record<string, unknown>
        await writeFile(`${configFile}.truoc-khi-doi`, JSON.stringify(config, null, '\t'))
        await writeFile(configFile, JSON.stringify({ ...config, dataPath: target }, null, '\t'))
        log.info(`FreeShow: dữ liệu chuyển sang ${target} (bản cũ còn ở ${data})`)
      })
    },
  }
}

export type FreeshowFolders = ReturnType<typeof createFreeshowFolders>
