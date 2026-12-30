import { Logo } from '@/components/ui/Logo'

// The set-up pages share a dark top and a light sheet, with a till roll that prints longer at each step.
export function SetupPage({ at, of = 3, title, intro, narrow, action, children }) {
  return (
    <div className="min-h-dvh auth-night">
      <header className={`mx-auto px-5 md:px-8 pt-6 pb-24 md:pb-28 text-white ${narrow ? 'max-w-[720px]' : 'max-w-[1080px]'}`}>
        <div className="flex items-center justify-between gap-5"><Logo white className="h-7" /><p className="text-[14.5px] text-white/80">Step {at} of {of}</p></div>
        <div className="h-1.5 rounded-full bg-white/15 mt-5 overflow-hidden"><span className="block h-full rounded-full bg-[#34D399] transition-[width] duration-500" style={{ width: `${(at / of) * 100}%` }} /></div>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 mt-9 md:mt-12"><div className="max-w-[640px]"><h1 className="font-display text-[36px] md:text-[52px] leading-[1.02] font-semibold tracking-[-0.035em] text-balance">{title}</h1><p className="text-[16px] md:text-[17px] leading-relaxed text-white/85 mt-3">{intro}</p></div>{action}</div>
      </header>
      <main className="bg-[var(--surface)] rounded-t-[30px] md:rounded-t-[40px] -mt-14 md:-mt-16 min-h-[60dvh]"><div className={`mx-auto px-5 md:px-8 pt-8 md:pt-11 pb-32 ${narrow ? 'max-w-[720px]' : 'max-w-[1080px]'}`}>{children}</div></main>
    </div>
  )
}
