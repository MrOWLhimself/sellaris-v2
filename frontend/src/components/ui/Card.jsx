import { cn } from '@/lib/utils'

export function Card({ className, children, ...props }) {
  return (
    <div
      className={cn(
        'panel p-5',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

/*
  MetricCard — the small stat tiles used across dashboards
  (today's till, gross profit, open tabs, low stock count).
  `trend` is optional: 'up' | 'down' | undefined.
*/
export function MetricCard({ label, value, trend, className }) {
  const trendColor =
    trend === 'up'
      ? 'text-[var(--success)]'
      : trend === 'down'
        ? 'text-[var(--danger)]'
        : 'text-[var(--ink-text)]'

  return (
    <div
      className={cn(
        'panel p-4 md:p-5',
        className
      )}
    >
      <div className="text-[13px] text-[var(--ink-text-muted)] mb-1.5">{label}</div>
      <div className={cn('font-display text-[26px] font-semibold leading-tight tabular-nums', trendColor)}>
        {trend === 'up' && <span className="text-[13px] mr-0.5">↑</span>}
        {trend === 'down' && <span className="text-[13px] mr-0.5">↓</span>}
        {value}
      </div>
    </div>
  )
}
