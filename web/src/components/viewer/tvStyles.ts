// Kiểu nút cho màn hình TV: to, focus rất rõ (viền vàng) để dùng bằng remote.
export const tvFocus =
  'outline-none focus-visible:ring-4 focus-visible:ring-amber-400 focus-visible:ring-offset-4 focus-visible:ring-offset-zinc-950'

export const tvButton = `inline-flex min-h-16 items-center justify-center gap-3 rounded-2xl px-8 text-2xl font-semibold transition-colors ${tvFocus}`

export const tvPrimary = 'bg-[#c62828] text-white hover:bg-[#b71c1c] focus-visible:bg-[#b71c1c]'

export const tvSecondary = 'bg-white/10 text-white hover:bg-white/20 focus-visible:bg-white/20'
