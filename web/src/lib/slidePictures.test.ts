import { describe, expect, it, vi } from 'vitest'
import { createSlidePictures } from './slidePictures'

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('ảnh slide PowerPoint', () => {
  it('mỗi lần chỉ xin 2 ảnh, đúng thứ tự; xin rồi thì không xin lại', async () => {
    const answers: Array<(picture: string) => void> = []
    const take = vi.fn((_show: string, _index: number) => new Promise<string>((resolve) => answers.push(resolve)))
    const pictures = createSlidePictures(take)
    const all = [1, 2, 3].map((index) => pictures.get('a.pptx', index))
    expect(take.mock.calls.map(([, index]) => index)).toEqual([1, 2])
    answers[0]('anh 1')
    await tick()
    expect(take.mock.calls.map(([, index]) => index)).toEqual([1, 2, 3])
    answers[1]('anh 2')
    answers[2]('anh 3')
    expect(await Promise.all(all)).toEqual(['anh 1', 'anh 2', 'anh 3'])
    expect(await pictures.get('a.pptx', 2)).toBe('anh 2')
    expect(take).toHaveBeenCalledTimes(3)
  })

  it('ảnh hỏng thì lần sau xin lại, không chặn ảnh khác; vừa sửa file thì xin lại hết', async () => {
    const take = vi.fn().mockRejectedValueOnce(new Error('bận')).mockResolvedValue('anh')
    const pictures = createSlidePictures(take)
    await expect(pictures.get('a.pptx', 1)).rejects.toThrow('bận')
    expect(await pictures.get('a.pptx', 1)).toBe('anh')
    pictures.clear()
    await pictures.get('a.pptx', 1)
    expect(take).toHaveBeenCalledTimes(3)
  })
})
