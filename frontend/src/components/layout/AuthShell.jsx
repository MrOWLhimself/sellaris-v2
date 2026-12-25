import { Logo } from '@/components/ui/Logo'

export function AuthShell({ title, intro, wide, children }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-[var(--violet)]">
      <Logo white className="h-11 mb-8" />
      <div className={`w-full ${wide ? 'max-w-[480px]' : 'max-w-[400px]'} bg-[var(--surface)] rounded-[var(--radius-lg)] p-7`}>
        {title && <h1 className="font-[var(--font-display)] text-[20px] font-medium mb-1.5">{title}</h1>}
        {intro && <p className="text-[13px] text-[var(--ink-text-muted)] mb-6">{intro}</p>}
        {children}
      </div>
    </div>
  )
}
