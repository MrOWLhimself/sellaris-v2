import waitress from './img/waitress.webp'
import kitchen from './img/kitchen.webp'
import closing from './img/closing.webp'
import owner from './img/owner.webp'

const naira = (n) => `₦${Math.round(n).toLocaleString('en-NG')}`
const $ = (id) => document.getElementById(id)

const MENU = [
  { name: 'Jollof rice', price: 3500 },
  { name: 'Suya', price: 3000 },
  { name: 'Pepper soup', price: 4000 },
  { name: 'Chapman', price: 2000 },
  { name: 'Malt', price: 1000 },
  { name: 'Water', price: 500 },
]
const order = new Map([['Suya', 1], ['Malt', 2]])

function draw(added) {
  const rows = MENU.filter((m) => order.has(m.name))
  $('lines').replaceChildren(...rows.map((m) => {
    const qty = order.get(m.name)
    const li = document.createElement('li')
    if (m.name === added) li.className = 'new'
    const name = document.createElement('span')
    name.textContent = `${qty} × ${m.name}`
    const sum = document.createElement('span')
    sum.textContent = naira(qty * m.price)
    const minus = document.createElement('button')
    minus.type = 'button'
    minus.textContent = '−'
    minus.setAttribute('aria-label', `Remove one ${m.name}`)
    minus.onclick = () => { qty > 1 ? order.set(m.name, qty - 1) : order.delete(m.name); draw() }
    li.append(minus, name, sum)
    return li
  }))
  const subtotal = rows.reduce((s, m) => s + m.price * order.get(m.name), 0)
  $('subtotal').textContent = naira(subtotal)
  $('vat').textContent = naira(subtotal * 0.075)
  $('total').textContent = naira(subtotal * 1.075)
  $('sell').disabled = rows.length === 0
}

$('tiles').append(...MENU.map((m) => {
  const b = document.createElement('button')
  b.type = 'button'
  const name = document.createElement('span')
  name.textContent = m.name
  const price = document.createElement('span')
  price.textContent = naira(m.price)
  b.append(name, price)
  b.onclick = () => {
    $('done').textContent = ''
    order.set(m.name, (order.get(m.name) || 0) + 1)
    draw(m.name)
  }
  return b
}))

$('sell').onclick = () => {
  const count = [...order.values()].reduce((a, b) => a + b, 0)
  const total = $('total').textContent
  const finish = () => {
    order.clear()
    draw()
    $('receipt').classList.remove('tear')
    $('done').textContent = `${total} in. Not a naira missing. Your stock just went down by ${count}, all by itself.`
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish()
  $('sell').disabled = true
  $('receipt').classList.add('tear')
  setTimeout(finish, 420)
}

const ROLES = [
  ['Take sales and record payments', 1, 1, 1],
  ['Open and close their own shift', 1, 1, 1],
  ['Confirm money collected at the tables', 1, 1, 1],
  ['Confirm a payment they took themselves', 0, 1, 1],
  ['Approve a shortage', 0, 1, 1],
  ['Give refunds', 0, 1, 1],
  ['Change prices and stock', 0, 1, 1],
  ['See costs, expenses and profit', 0, 1, 1],
  ['Invite staff and change settings', 0, 0, 1],
]
$('roles').append(...ROLES.map(([label, ...who]) => {
  const tr = document.createElement('tr')
  const th = document.createElement('th')
  th.scope = 'row'
  th.textContent = label
  tr.append(th, ...who.map((yes) => {
    const td = document.createElement('td')
    td.className = yes ? 'yes' : 'no'
    td.textContent = yes ? 'Yes' : 'No'
    return td
  }))
  return tr
}))

draw()

const SCREENS = {
  waitress: { src: waitress, phone: true, alt: 'A phone showing tables as coloured tiles, with an alert that Table 7 is ready', title: 'She never has to walk back to ask.', text: 'She takes the order at the table and it reaches the bar in a moment. When it’s ready her phone calls her, again and again until she answers. Then she takes payment right there.' },
  kitchen: { src: kitchen, alt: 'Kitchen display with five orders, each showing the table, the waitress and how long it has waited', title: 'No shouting. No lost paper.', text: 'Every order shows the table, who took it and how long it has waited. The colour changes when somebody has been hungry too long.' },
  closing: { src: closing, alt: 'Closing page listing table payments to confirm and each person’s sales', title: 'Every person’s money, settled by name.', text: 'Cash and transfers collected at the table wait here until the cashier confirms them. What hasn’t been handed in is on the screen before anyone goes home.' },
  owner: { src: owner, alt: 'Owner dashboard with today’s sales, gross profit and open tickets', title: 'You can be at home and still be there.', text: 'Today’s sales and profit, what is running low, and which orders nobody has picked up. Live, on whatever phone is in your hand.' },
}
const tabs = [...$('tabs').children]
function show(tab) {
  const s = SCREENS[tab.id.slice(4)]
  tabs.forEach((t) => { t.setAttribute('aria-selected', t === tab); t.tabIndex = t === tab ? 0 : -1 })
  $('panel').setAttribute('aria-labelledby', tab.id)
  $('say-title').textContent = s.title
  $('say-text').textContent = s.text
  $('shot').className = s.phone ? 'shot phone' : 'shot'
  $('shot-img').src = s.src
  $('shot-img').alt = s.alt
}
tabs.forEach((t, i) => {
  t.onclick = () => show(t)
  t.onkeydown = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    const next = tabs[(i + step + tabs.length) % tabs.length]
    next.focus(); show(next)
  }
})
show(tabs[0])

// Prices on this page follow the ones set in Admin. The page already shows the usual ones if this cannot be read.
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/price_list`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: key }, body: '{}' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
  if (!d?.plans) return
  document.getElementById('days').textContent = d.trial_days
  document.querySelectorAll('[data-plan]').forEach((el) => {
    const p = d.plans.find((x) => x.code === el.dataset.plan)
    if (!p) return el.remove()
    el.querySelector('h3').textContent = p.name
    el.querySelector('[data-month]').textContent = naira(p.price)
    if (p.price > 0) el.querySelector('[data-year]').textContent = `or ${naira(p.price * 10)} a year`
    el.querySelector('[data-who]').textContent = `${p.stores == null ? 'Any number of stores' : `${p.stores} store${p.stores > 1 ? 's' : ''}`}. You and ${p.staff == null ? 'any number of' : p.staff} staff.`
  })
  document.querySelectorAll('[data-extra]').forEach((el) => {
    const field = { site: 'site_price', setup: 'site_setup', payroll: 'payroll_price' }[el.dataset.extra]
    const v = field ? d.plans.find((p) => p[field])?.[field] : d.plans.find((p) => p.code === el.dataset.extra)?.store_price
    if (v) el.textContent = naira(v)
  })
}).catch(() => {})
