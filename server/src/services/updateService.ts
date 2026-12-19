// Cập nhật phần mềm từ trang điều khiển: hỏi GitHub có bản mới (nhánh main) rồi mở cửa sổ cập nhật trên máy chính.
// Cửa sổ đó (scripts/cap-nhat.ps1 -TuWeb) tắt hệ thống, git pull --ff-only, dựng lại web rồi tự bật lại.
import type { UpdateInfo } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'

export interface UpdateServiceOptions {
  /** Chạy git trong thư mục phần mềm, trả stdout đã cắt khoảng trắng; lỗi thì ném. */
  git: (args: string[]) => Promise<string>
  isStreaming: () => boolean
  /** Mở cửa sổ cập nhật (tiến trình tách rời, không bị tắt theo server). */
  launchUpdater: () => void
}

const NO_GITHUB = 'Không hỏi được GitHub. Kiểm tra internet của máy chính rồi mở lại Cài đặt.'

/** "2026-12-19T08:30:00+07:00|e748ba9" → "19/12/2026 (e748ba9)". */
export function formatVersion(raw: string): string {
  const [date, hash] = raw.split('|')
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? '')
  if (!match || !hash) return raw || 'không rõ'
  return `${match[3]}/${match[2]}/${match[1]} (${hash})`
}

export function createUpdateService({ git, isStreaming, launchUpdater }: UpdateServiceOptions) {
  let version: string | null = null
  let launched = false

  const currentVersion = async (): Promise<string> => {
    if (version) return version
    try {
      version = formatVersion(await git(['log', '-1', '--format=%cI|%h']))
    } catch {
      version = 'không rõ'
    }
    return version
  }

  const check = async (): Promise<UpdateInfo> => {
    const current = await currentVersion()
    let branch: string
    try {
      branch = await git(['rev-parse', '--abbrev-ref', 'HEAD'])
    } catch {
      return { currentVersion: current, newChanges: null, message: 'Thư mục phần mềm không có Git. Gọi anh Daniel.' }
    }
    if (branch !== 'main') {
      return {
        currentVersion: current,
        newChanges: null,
        message: `Máy đang dùng bản thử (${branch}), không phải bản chính nên không tự cập nhật. Gọi anh Daniel.`,
      }
    }
    try {
      await git(['fetch', 'origin', 'main'])
      const count = Number.parseInt(await git(['rev-list', '--count', 'HEAD..origin/main']), 10)
      return { currentVersion: current, newChanges: Number.isNaN(count) ? null : count, message: Number.isNaN(count) ? NO_GITHUB : null }
    } catch {
      return { currentVersion: current, newChanges: null, message: NO_GITHUB }
    }
  }

  return {
    /** Đọc bản đang chạy 1 lần lúc bật server. */
    currentVersion,
    /** Bản đã đọc (chưa đọc xong thì undefined), cho GET /api/status. */
    knownVersion: (): string | undefined => version ?? undefined,
    /** GET /api/update */
    check,
    /** POST /api/update: kiểm lại lần nữa rồi mở cửa sổ cập nhật. */
    async start(): Promise<void> {
      if (isStreaming()) throw new ServiceError('conflict', 'Đang phát sóng, không cập nhật được. Bấm DỪNG PHÁT rồi thử lại.')
      if (launched) throw new ServiceError('conflict', 'Đang cập nhật rồi. Xem cửa sổ "Cập nhật Live Nhà Thờ" trên máy chính.')
      const info = await check()
      if (info.newChanges === null) throw new ServiceError('not-ready', info.message ?? NO_GITHUB)
      if (info.newChanges === 0) throw new ServiceError('conflict', 'Phần mềm đã là bản mới nhất, không cần cập nhật.')
      log.info(`Bắt đầu cập nhật phần mềm (${info.newChanges} thay đổi mới)`)
      try {
        launchUpdater()
      } catch {
        throw new ServiceError('not-ready', 'Không mở được cửa sổ cập nhật. Mở thư mục C:\\LiveStream\\scripts, bấm đúp Cap-nhat.cmd.')
      }
      launched = true
    },
  }
}

export type UpdateService = ReturnType<typeof createUpdateService>
