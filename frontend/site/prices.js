// Prices and what each plan has follow the ones set in Admin. The page already shows the usual ones if this cannot be read.
const naira = (n) => `₦${Math.round(n).toLocaleString('en-NG')}`
const all = (q) => document.querySelectorAll(q)
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/price_list`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: key }, body: '{}' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
  if (!d?.plans) return
  all('[data-days]').forEach((el) => { el.textContent = d.trial_days })
  all('[data-plan]').forEach((el) => {
    const p = d.plans.find((x) => x.code === el.dataset.plan)
    if (!p) return el.remove()
    const put = (q, text) => { const x = el.querySelector(q); if (x) x.textContent = text }
    put('h3', p.name); put('[data-month]', naira(p.price)); if (p.price > 0) put('[data-year]', `or ${naira(p.price * 10)} a year`)
    put('[data-who]', `${p.stores == null ? 'Any number of stores' : `${p.stores} store${p.stores > 1 ? 's' : ''}`}. You and ${p.staff == null ? 'any number of' : p.staff} staff.`)
  })
  all('[data-extra]').forEach((el) => {
    const field = { site: 'site_price', setup: 'site_setup', payroll: 'payroll_price' }[el.dataset.extra]
    const v = field ? d.plans.find((p) => p[field])?.[field] : d.plans.find((p) => p.code === el.dataset.extra)?.store_price
    if (v) el.textContent = naira(v)
  })
  all('[data-has]').forEach((el) => { const p = d.plans.find((x) => x.code === el.dataset.of); if (!p || !el.dataset.has) return; const yes = p.features.includes(el.dataset.has); el.textContent = yes ? 'Yes' : p[{ payroll: 'payroll_price', premium_site: 'site_price' }[el.dataset.has]] ? 'Extra' : 'No'; el.className = yes ? 'yes' : 'no' })
  all('[data-from]').forEach((el) => { const p = el.dataset.from && d.plans.find((x) => x.features.includes(el.dataset.from)); if (p) el.textContent = p.code === 'free' ? 'Free' : p === d.plans.at(-1) ? p.name : `From ${p.name}` })
}).catch(() => {})
