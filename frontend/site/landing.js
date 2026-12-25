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
    $('done').textContent = `${total} sold. In your shop, stock just went down by ${count}.`
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish()
  $('sell').disabled = true
  $('receipt').classList.add('tear')
  setTimeout(finish, 420)
}

const ROLES = [
  ['Take sales and record payments', 1, 1, 1],
  ['Open and close their own shift', 1, 1, 1],
  ['Confirm payments and approve shortages', 0, 1, 1],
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
