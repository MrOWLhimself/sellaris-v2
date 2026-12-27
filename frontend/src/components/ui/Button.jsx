import { cn } from '@/lib/utils'

/*
  Variants:
    primary   — violet fill. One per view/section. The single action that matters.
    secondary — bordered, transparent bg. The default for everything else.
    ghost     — no border, no bg. Low-emphasis actions (cancel, dismiss).
    danger    — red fill. Destructive actions only (delete, void sale).

  Sizes: sm (40px), md (44px, default), lg (52px, used on POS till for thumb targets).
*/

const variants = {
  // Violet with white text on light pages, white with plum text on the dark stage.
  primary:
    'bg-[var(--fill)] text-[var(--on-fill)] hover:bg-[var(--fill-hover)] shadow-[0_10px_22px_-12px_rgba(106,60,181,0.9)] active:scale-[0.98]',
  secondary:
    'bg-[var(--surface)] border border-[var(--line-strong)] text-[var(--ink-text)] hover:bg-[var(--surface-2)] active:scale-[0.98]',
  ghost:
    'bg-transparent text-[var(--ink-text-muted)] hover:text-[var(--ink-text)] hover:bg-[var(--surface-2)]',
  danger:
    'bg-[var(--danger)] text-white hover:opacity-90 active:scale-[0.98]',
  gold:
    'bg-[var(--gold)] text-[#1B1608] hover:opacity-90 active:scale-[0.98]',
}

const sizes = {
  sm: 'h-10 px-3.5 text-[14px]',
  md: 'h-11 px-4.5 text-[14.5px]',
  lg: 'h-13 px-6 text-[16px]',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  disabled,
  ...props
}) {
  return (
    <button
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-[var(--radius)] font-semibold transition-all duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--violet-bright)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ink)]',
        disabled && 'opacity-40 cursor-not-allowed pointer-events-none',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
