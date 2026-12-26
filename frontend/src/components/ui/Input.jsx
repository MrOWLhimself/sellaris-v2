import { cn } from '@/lib/utils'

export function Input({ className, ...props }) {
  return (
    <input
      className={cn(
        'h-11 w-full rounded-[var(--radius)] bg-[var(--surface)] border border-[var(--line-strong)]',
        'px-3.5 text-[14px] text-[var(--ink-text)] placeholder:text-[var(--ink-text-faint)]',
        'focus:outline-none focus:ring-4 focus:ring-[var(--violet)]/15 focus:border-[var(--violet)]',
        'transition-shadow duration-150',
        className
      )}
      {...props}
    />
  )
}

export function Label({ className, children, ...props }) {
  return (
    <label
      className={cn('block text-[13px] font-medium text-[var(--ink-text)] mb-1.5', className)}
      {...props}
    >
      {children}
    </label>
  )
}

export function Select({ className, children, ...props }) {
  return (
    <select
      className={cn(
        'h-11 w-full rounded-[var(--radius)] bg-[var(--surface)] border border-[var(--line-strong)]',
        'px-3.5 text-[14px] text-[var(--ink-text)]',
        'focus:outline-none focus:ring-4 focus:ring-[var(--violet)]/15 focus:border-[var(--violet)]',
        'transition-shadow duration-150',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
}

export function Textarea({ className, ...props }) {
  return (
    <textarea
      className={cn(
        'w-full rounded-[var(--radius)] bg-[var(--surface)] border border-[var(--line-strong)]',
        'px-3.5 py-2.5 text-[14px] leading-snug text-[var(--ink-text)] placeholder:text-[var(--ink-text-faint)]',
        'focus:outline-none focus:ring-4 focus:ring-[var(--violet)]/15 focus:border-[var(--violet)]',
        className
      )}
      {...props}
    />
  )
}
