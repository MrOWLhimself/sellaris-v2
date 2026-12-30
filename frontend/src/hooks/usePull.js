import { useEffect, useRef, useState } from 'react'
import { createElement as h } from 'react'
import { RotateCw } from 'lucide-react'
import { installed, tap } from '@/lib/pwa'

const FAR = 74
// The installed app has no browser bar, so pulling the page down is how people ask for fresh numbers.
export function usePull(on) {
  const [turn, setTurn] = useState(0)
  const [pull, setPull] = useState(0)
  const at = useRef({ y: null, d: 0 })
  useEffect(() => {
    if (!on || !installed() || !window.matchMedia('(pointer: coarse)').matches) return
    const me = at.current
    // Only from the very top, and never inside something that scrolls by itself.
    const inner = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) if (e.scrollTop > 0 || e.tagName === 'DIALOG' || (e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(e).overflowX))) return true; return false }
    const start = (e) => { me.y = window.scrollY <= 0 && e.touches.length === 1 && !inner(e.target) ? e.touches[0].clientY : null; me.d = 0 }
    const move = (e) => {
      if (me.y == null) return
      const d = window.scrollY > 0 ? 0 : Math.max(0, (e.touches[0].clientY - me.y) * 0.45)
      if (d >= FAR && me.d < FAR) tap()
      me.d = d; setPull(d > 8 ? Math.min(d, FAR + 16) : 0)
    }
    const end = () => { if (me.y != null && me.d >= FAR) setTurn((n) => n + 1); me.y = null; me.d = 0; setPull(0) }
    window.addEventListener('touchstart', start, { passive: true }); window.addEventListener('touchmove', move, { passive: true })
    window.addEventListener('touchend', end); window.addEventListener('touchcancel', end)
    return () => { window.removeEventListener('touchstart', start); window.removeEventListener('touchmove', move); window.removeEventListener('touchend', end); window.removeEventListener('touchcancel', end) }
  }, [on])
  return { turn, pull }
}
export const PullMark = ({ pull }) => (pull ? h('div', { 'aria-hidden': true, className: 'md:hidden fixed z-20 left-1/2 w-10 h-10 -ml-5 rounded-full bg-white shadow-[var(--shadow-lift)] grid place-items-center', style: { top: `calc(var(--safe-t) + ${20 + pull * 0.7}px)`, opacity: Math.min(1, pull / 50), color: pull >= FAR ? 'var(--brand)' : 'var(--ink-text-faint)' } }, h(RotateCw, { size: 19, style: { transform: `rotate(${pull * 4}deg)` } })) : null)
