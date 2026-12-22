interface Props {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

/** Ô tick "có hiện phần này không". */
export function ShowCheckbox({ label, checked, onChange }: Props) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium">
      <input type="checkbox" className="size-5 shrink-0 accent-zinc-900" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}
