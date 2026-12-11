import { Icon, IconName } from './icon'
import { Badge } from './ui/Badge'

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">{title}</h1>
        {subtitle && <p className="text-sm text-stone-600 mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string
  value: string | number
  hint?: string
  icon: IconName
}) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500">{label}</p>
          <p className="mt-2 text-2xl font-bold text-stone-900">{value}</p>
          {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
        </div>
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
          <Icon name={icon} className="h-5 w-5" />
        </span>
      </div>
    </div>
  )
}

const statusVariants: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
  active: 'success',
  confirmed: 'info',
  accepted: 'success',
  delivered: 'success',
  completed: 'success',
  in_transit: 'info',
  out_for_delivery: 'info',
  pending: 'warning',
  requested: 'warning',
  countered: 'warning',
  rejected: 'error',
  cancelled: 'error',
}

export function StatusBadge({ status }: { status: string }) {
  const variant = statusVariants[status] || 'default'
  return <Badge variant={variant}>{status.replace(/_/g, ' ')}</Badge>
}
