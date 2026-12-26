// Ảnh slide PowerPoint cho bảng slide: mỗi lần chỉ xin 2 ảnh (PowerPoint chụp từng tấm, xin dồn thì lệnh khác phải chờ), xin rồi thì nhớ.
const AT_ONCE = 2
const MAX_KEPT = 400

interface Job {
  key: string
  show: string
  index: number
  done: (picture: string) => void
  fail: (error: unknown) => void
}

export function createSlidePictures(take: (show: string, index: number) => Promise<string>) {
  const kept = new Map<string, Promise<string>>()
  const queue: Job[] = []
  let running = 0

  async function run(job: Job): Promise<void> {
    running++
    try {
      job.done(await take(job.show, job.index))
    } catch (error) {
      kept.delete(job.key) // hỏng thì lần sau xin lại
      job.fail(error)
    } finally {
      running--
      next()
    }
  }

  function next(): void {
    const job = running < AT_ONCE ? queue.shift() : undefined
    if (job) void run(job)
  }

  return {
    get(show: string, index: number): Promise<string> {
      const key = `${index}|${show}`
      const known = kept.get(key)
      if (known) return known
      if (kept.size >= MAX_KEPT) kept.clear()
      const picture = new Promise<string>((done, fail) => queue.push({ key, show, index, done, fail }))
      kept.set(key, picture)
      next()
      return picture
    },
    /** Vừa sửa file PowerPoint: quên ảnh cũ. */
    clear: () => kept.clear(),
  }
}
