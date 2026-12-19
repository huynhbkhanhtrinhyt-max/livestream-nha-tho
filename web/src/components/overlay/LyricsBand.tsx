import { LowerBand } from './LowerBand'

/** Cỡ chữ lời cố định cho mọi slide (Daniel chốt 19/12): 3% bề ngang ≈ 58px trên hình 1920. */
const LYRICS_FONT_CQW = 3

/** Lời bài hát ở dải đáy (Be Vietnam Pro đậm), cùng 1 cỡ chữ ở mọi slide; dòng dài thì xuống dòng cho cân. */
export function LyricsBand({ lines }: { lines: string[] }) {
  return (
    <LowerBand>
      <div
        key={lines.join('\n')}
        className="animate-in fade-in flex max-w-full flex-col items-center text-center leading-tight font-bold text-white duration-200"
        style={{ fontSize: `${LYRICS_FONT_CQW}cqw`, textShadow: '0 2px 8px rgba(0,0,0,.85)' }}
      >
        {lines.map((line, i) => (
          <span key={i} className="text-balance">
            {line}
          </span>
        ))}
      </div>
    </LowerBand>
  )
}
