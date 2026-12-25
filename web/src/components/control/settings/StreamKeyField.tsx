import { ChevronDown, Trash2 } from 'lucide-react'
import type { RestreamSetting, RestreamTarget } from '@shared/protocol'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export interface KeyDraft {
  key: string
  server: string
  /** Bấm "Xoá key": lưu xong thì không phát lên nền tảng này được nữa. */
  clear: boolean
}

const INFO: Record<RestreamTarget, { name: string; where: string }> = {
  youtube: { name: 'YouTube', where: 'YouTube Studio → Phát trực tiếp → Khoá sự kiện phát trực tiếp (chọn khoá cố định)' },
  facebook: { name: 'Facebook', where: 'Facebook → Video trực tiếp → Khoá sự kiện trực tiếp, bật "Dùng khoá sự kiện cố định"' },
}

interface Props {
  target: RestreamTarget
  current: RestreamSetting
  draft: KeyDraft
  onChange: (draft: KeyDraft) => void
}

/** 1 ô dán stream key (YouTube hoặc Facebook). Key đã lưu chỉ hiện 4 ký tự cuối. */
export function StreamKeyField({ target, current, draft, onChange }: Props) {
  const { name, where } = INFO[target]
  const hasKey = current.keyHint !== null && !draft.clear
  const id = `key-${target}`

  return (
    <section className="space-y-2 rounded-lg border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor={id} className="text-base font-semibold">
          {name}
        </Label>
        {draft.clear ? (
          <Badge variant="outline" className="text-red-600 dark:text-red-400">
            Sẽ xoá key khi bấm Lưu
          </Badge>
        ) : hasKey ? (
          <Badge variant="secondary">
            Đang có key …{current.keyHint}
            {current.fromEnv ? ' (trong file .env)' : ''}
          </Badge>
        ) : (
          <Badge variant="outline">Chưa có key</Badge>
        )}
      </div>
      <div className="flex gap-2">
        <Input
          id={id}
          autoComplete="off"
          spellCheck={false}
          className="h-10"
          placeholder={hasKey ? `Dán key ${name} mới để đổi (để trống = giữ key cũ)` : `Dán stream key ${name} vào đây`}
          value={draft.key}
          onChange={(e) => onChange({ ...draft, key: e.target.value, clear: false })}
        />
        {hasKey && (
          <Button
            type="button"
            variant="outline"
            className="h-10"
            aria-label={`Xoá key ${name}`}
            onClick={() => onChange({ ...draft, key: '', clear: true })}
          >
            <Trash2 /> Xoá
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Lấy ở: {where}</p>
      <Collapsible>
        <CollapsibleTrigger className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ChevronDown className="size-3" /> Máy chủ (thường để nguyên)
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-2">
          <Input
            aria-label={`Máy chủ ${name}`}
            className="h-9 font-mono text-xs"
            value={draft.server}
            onChange={(e) => onChange({ ...draft, server: e.target.value })}
          />
        </CollapsibleContent>
      </Collapsible>
    </section>
  )
}
