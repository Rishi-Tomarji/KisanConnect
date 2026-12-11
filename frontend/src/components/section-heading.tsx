import { cn } from "@/utils/cn"

export interface SectionHeadingProps {
  eyebrow?: string
  title: string
  description?: string
  align?: "left" | "center"
  className?: string
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  className,
}: SectionHeadingProps) {
  return (
    <div className={cn(align === "center" ? "text-center" : "text-left", className)}>
      {eyebrow && (
        <p className="text-xs font-bold uppercase tracking-widest text-primary-700">{eyebrow}</p>
      )}
      <h2 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">{title}</h2>
      {description && (
        <p className={cn("mt-3 max-w-2xl leading-7 text-stone-600", align === "center" && "mx-auto")}>
          {description}
        </p>
      )}
    </div>
  )
}
