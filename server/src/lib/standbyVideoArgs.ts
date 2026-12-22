// Lệnh ffmpeg cho video nền màn chờ: H264 1080p ≤ 30 hình/giây + AAC là kiểu mọi TV đời cũ trong nhà thờ đọc được
// (video iPhone thường là HEVC, TV cũ và nhiều Chrome không phát được).

import { STANDBY_VIDEO_MAX_SECONDS } from '../../../shared/protocol'

export function convertArgs(input: string, output: string): string[] {
  return [
    '-hide_banner', '-nostats', '-y', '-i', input,
    '-t', String(STANDBY_VIDEO_MAX_SECONDS), '-map', '0:v:0', '-map', '0:a:0?', '-sn', '-dn', '-map_metadata', '-1',
    '-vf', "scale=w='min(1920,iw)':h='min(1080,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,format=yuv420p",
    '-fpsmax', '30',
    '-c:v', 'libx264', '-preset', 'veryfast', '-profile:v', 'high', '-level', '4.1',
    '-crf', '23', '-maxrate', '4M', '-bufsize', '8M',
    '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-ar', '48000',
    '-movflags', '+faststart', '-f', 'mp4', '-progress', 'pipe:1', output,
  ]
}

/** 1 khung hình làm ảnh nền: điện thoại chỉ hiện ảnh này, TV hiện trong lúc video chưa tải xong. */
export function posterArgs(video: string, output: string, seconds: number): string[] {
  return ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(Math.min(1, seconds / 2)), '-i', video, '-frames:v', '1', '-q:v', '3', output]
}

/** Dòng `Duration: 00:01:02.50` ffmpeg in lúc mở file → giây. */
export function parseDuration(text: string): number | null {
  const match = /Duration: (\d+):(\d\d):(\d\d(?:\.\d+)?)/.exec(text)
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : null
}

/** `out_time_us=…` của `-progress` → phần trăm (tối đa 99: 100 chỉ khi xong hẳn). */
export function parsePercent(text: string, totalSeconds: number): number | null {
  const last = [...text.matchAll(/out_time_us=(\d+)/g)].at(-1)
  if (!last || totalSeconds <= 0) return null
  return Math.min(99, Math.round((Number(last[1]) / 1_000_000 / totalSeconds) * 100))
}
