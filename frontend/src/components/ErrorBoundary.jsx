import { Component, Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Loading } from '@/components/ui/Kit'
import { logAudit } from '@/lib/audit'
import { note } from '@/lib/track'
import { Logo } from '@/components/ui/Logo'
import { Button } from '@/components/ui/Button'

// Without this, ANY unhandled render error (a null pointer, a bad
// prop, whatever) white-screens the entire app with zero explanation
// — the worst possible outcome for a business tool someone's actively
// using at a till. This catches it, shows a real recovery option, and
// logs it so it's not a silent, unreproducible mystery later.
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('Sellaris crashed:', error, info)
    note('problem', 'The app crashed')
    logAudit('app_error', {
      message: error?.message,
      stack: error?.stack?.slice(0, 2000),
      componentStack: info?.componentStack?.slice(0, 2000),
    }).catch(() => {}) // never let logging itself crash the crash handler
  }

  // Moving to another page clears the problem.
  componentDidUpdate(prev) { if (this.state.hasError && prev.at !== this.props.at) this.setState({ hasError: false, error: null }) }

  render() {
    if (this.state.hasError && this.props.page) return (
      <div role="alert" className="panel m-4 p-6 max-w-[520px]">
        <h1 className="font-display text-[22px] font-semibold mb-1.5">This page could not open</h1>
        <p className="text-[15px] text-[var(--ink-text-muted)] mb-5">The rest of Sellaris still works. We have been told about it.</p>
        <div className="flex flex-wrap gap-2"><Button variant="primary" onClick={() => this.setState({ hasError: false, error: null })}>Try again</Button><Button onClick={() => { window.location.hash = '#/' }}>Go to the first page</Button></div>
      </div>
    )
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6" style={{ background: '#FAFAFC' }}>
          <div className="max-w-[420px] text-center">
            <Logo className="h-8 mx-auto mb-4" />
            <h1 className="text-[16px] font-medium mb-2" style={{ color: '#17151F' }}>
              Something went wrong
            </h1>
            <p className="text-[14px] mb-5" style={{ color: '#6B6580' }}>
              This has been logged. Reload the page. If it keeps happening, tell Sellaris
              what you were doing.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-[10px] text-[14px] font-medium"
              style={{ background: '#10B981', color: '#03140D' }}
            >
              Reload
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// Each page sits in its own guard, so one broken page never takes the till down with it.
export function PageGuard() {
  const { pathname } = useLocation()
  return <ErrorBoundary page at={pathname}><Suspense fallback={<div><Loading /></div>}><Outlet /></Suspense></ErrorBoundary>
}
