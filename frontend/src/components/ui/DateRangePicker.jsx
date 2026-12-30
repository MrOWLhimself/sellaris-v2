export function daysAgo(n) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  // The business's own day, not UTC's.
  return d.toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })
}

export function DateRangePicker({ from, to, min, onFromChange, onToChange }) {
  return (
    <div className="flex gap-3 items-end mb-6 max-sm:w-full">
      <div className="max-sm:flex-1 min-w-0">
        <label className="block text-[14px] font-semibold mb-1.5">From</label>
        <input
          type="date"
          min={min}
          value={from}
          onChange={(e) => onFromChange(e.target.value)}
          className="h-11 max-sm:w-full rounded-[var(--radius)] bg-[var(--surface)] border border-[var(--line-strong)] px-3 text-[14px] text-[var(--ink-text)]"
        />
      </div>
      <div className="max-sm:flex-1 min-w-0">
        <label className="block text-[14px] font-semibold mb-1.5">To</label>
        <input
          type="date"
          min={min}
          value={to}
          onChange={(e) => onToChange(e.target.value)}
          className="h-11 max-sm:w-full rounded-[var(--radius)] bg-[var(--surface)] border border-[var(--line-strong)] px-3 text-[14px] text-[var(--ink-text)]"
        />
      </div>
    </div>
  )
}
