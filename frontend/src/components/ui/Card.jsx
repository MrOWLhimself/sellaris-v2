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
        'panel p-4.5 md:p-6',
        className
      )}
    >
      <div className="text-[14px] text-[var(--ink-text-muted)] mb-2">{label}</div>
      <div className={cn('font-display text-[28px] md:text-[34px] font-semibold leading-none tracking-[-0.035em] tabular-nums break-words', trendColor)}>
        {trend === 'up' && <span className="text-[14px] mr-0.5">↑</span>}
        {trend === 'down' && <span className="text-[14px] mr-0.5">↓</span>}
        {value}
      </div>
    </div>
  )
}
