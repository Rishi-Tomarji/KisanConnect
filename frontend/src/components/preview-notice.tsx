import { cn } from "@/utils/cn"
import { Icon } from "./icon"

export interface PreviewNoticeProps {
  children: React.ReactNode
  className?: string
}

export function PreviewNotice({ children, className }: PreviewNoticeProps) {
  return (
    <div
      className={cn(
        "rounded-xl bg-yellow-50 border border-yellow-200 p-4 flex items-start gap-3",
        className
      )}
      role="status"
      aria-live="polite"
    >
      <Icon name="info" className="h-5 w-5 text-yellow-700 mt-0.5 flex-shrink-0" />
      <div className="text-sm text-yellow-800">{children}</div>
    </div>
  )
}