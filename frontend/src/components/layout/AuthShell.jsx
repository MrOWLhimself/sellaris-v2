import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import { LanguagePicker } from '@/i18n/LanguagePicker'
import { Input } from '@/components/ui/Input'

// A till roll showing the end of a good day. Example figures only.
function ClosingTicket() {
  const row = (label, value) => <div className="flex justify-between gap-6 py-1.5"><dt>{label}</dt><dd className="tabular-nums font-medium text-[var(--ink-text)]">{value}</dd></div>
  return (
    <div className="w-[320px] rotate-[-3deg]" aria-hidden="true">
      <div className="h-2.5 rounded-full bg-black/45 -mx-4" />
      <div className="ticket bg-white text-[var(--ink-text-muted)] px-7 pt-6 pb-9 -mt-1 text-[14.5px]">
        <p className="font-display text-[20px] font-semibold text-[var(--ink-text)]">Shift closed, 01:12</p>
        <dl className="mt-3 pt-3 border-t-2 border-dashed border-[#D9CDEE]">{row('Sales tonight', '₦482,500')}{row('Transfers confirmed', '₦318,000')}{row('Cash expected', '₦164,500')}{row('Cash counted', '₦164,500')}</dl>
        <div className="mt-3 pt-3 border-t-2 border-dashed border-[#D9CDEE] flex justify-between items-baseline text-[var(--ink-text)]"><span className="text-[15px] font-semibold">Missing</span><span className="font-display text-[36px] leading-none font-semibold text-[var(--violet)]">₦0</span></div>
      </div>
    </div>
  )
}

// With `story` the page has a purple side that speaks to the owner. Without it, one quiet card.
export function AuthShell({ title, intro, wide, story, children }) {
  const body = (
    <>
      {title && <h1 className="font-display text-[30px] leading-[1.12] font-semibold mb-2">{title}</h1>}
      {intro && <p className="text-[15px] leading-relaxed text-[var(--ink-text-muted)] mb-7">{intro}</p>}
      {children}
      {!window.location.pathname.startsWith('/admin') && <LanguagePicker className="mt-8 max-w-[190px]" />}
    </>
  )
  if (!story) return (
    <div className="auth-night min-h-dvh flex flex-col items-center justify-center p-5">
      <Logo white className="h-10 mb-8" />
      <main className={`w-full ${wide ? 'max-w-[520px]' : 'max-w-[430px]'} bg-[var(--surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-lift)] p-6 sm:p-9`}>{body}</main>
    </div>
  )
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[1.05fr_1fr] bg-[var(--surface)]">
      <aside className="auth-night text-white px-6 py-7 lg:p-12 lg:min-h-dvh lg:sticky lg:top-0 lg:h-dvh flex flex-col justify-between overflow-hidden max-lg:rounded-b-[32px]">
        <Logo white className="h-9 self-start" />
        <div className="hidden lg:flex justify-center py-8"><ClosingTicket /></div>
        <div className="mt-7 lg:mt-0 max-w-[480px]"><p className="font-display text-[26px] lg:text-[40px] leading-[1.1] font-semibold text-balance">{story[0]}</p><p className="hidden lg:block text-[16px] leading-relaxed text-[#D3C5EE] mt-4">{story[1]}</p></div>
      </aside>
      <main className="flex items-center justify-center px-6 py-10 lg:p-12"><div className="w-full max-w-[410px]">{body}</div></main>
    </div>
  )
}

export function PasswordInput(props) {
  const [show, setShow] = useState(false)
  return (
    <span className="relative block">
      <Input {...props} type={show ? 'text' : 'password'} className="h-12 pr-12" />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-1 top-1 w-10 h-10 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--ink-text-muted)] hover:text-[var(--ink-text)]">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
    </span>
  )
}
