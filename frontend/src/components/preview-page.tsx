import { cn } from "@/utils/cn"
import { SectionHeading } from "./section-heading"

export interface PreviewPageProps {
  eyebrow?: string
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}

export function PreviewPage({
  eyebrow,
  title,
  description,
  children,
  className,
}: PreviewPageProps) {
  return (
    <section className={cn("py-12", className)}>
      <div className="container-custom">
        <SectionHeading eyebrow={eyebrow} title={title} description={description} />
        <div className="mt-8">{children}</div>
      </div>
    </section>
  )
}
