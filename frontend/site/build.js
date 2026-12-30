import fs from 'fs'
import path from 'path'
import { FEATURES, TRADES } from './words.js'

// Puts together each page of sellarisapp.com when it is built: header, footer, words, and what search engines read.
const SITE = 'https://sellarisapp.com'
const dir = import.meta.dirname
const part = (name) => fs.readFileSync(path.join(dir, 'parts', `${name}.html`), 'utf8')
const json = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))
const about = json('company.json'); const plans = json('plans.json').plans
export const PAGES = ['', 'about/', 'features/', 'pricing/', 'for/', ...Object.keys(TRADES).map((k) => `for/${k}/`), 'help/', 'security/', 'refunds/', 'contact/', 'privacy/', 'terms/', 'developers/']
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const naira = (n) => `₦${Number(n).toLocaleString('en-NG')}`
const opens = (key) => (key ? plans.find((p) => p.features.includes(key)) : plans[0])
const upTo = (p) => (p === plans.at(-1) ? p.name : `From ${p.name}`)
const extra = { payroll: 'payroll_price', premium_site: 'site_price' } // parts a smaller plan can add for a price
const START = 'https://v.sellarisapp.com/#/signup'

const company = () => [about.name && `<p>Sellaris is a product of ${about.name}${about.registration ? `, ${about.registration}` : ''}</p>`, about.address && `<p>${about.address}</p>`, about.email && `<p><a href="mailto:${about.email}">${about.email}</a></p>`, about.phone && `<p><a href="tel:${about.phone.replaceAll(' ', '')}">${about.phone}</a></p>`].filter(Boolean).join('')

const planLine = (code) => { const p = plans.find((x) => x.code === code); return `<p class="fit" data-plan="${code}">Most of this is in <b>${p.name}</b>, at <b data-month>${naira(p.price)}</b> a month. You can test every part free for <span data-days>14</span> days. <a href="/pricing/">See all prices</a></p>` }
const asks = (list) => list.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('\n          ')
function trade(key) {
  const t = TRADES[key]
  return `<!--top-->
    <div class="band trade"><div class="wrap"><div><h1>${t.h1}</h1><p>${t.lead}</p><div class="act"><a class="btn btn-light btn-big" href="${START}">Start free</a><a class="btn btn-line btn-big" href="/contact/">Ask a question</a></div></div>
      <img class="phone" src="/img/${t.img}.webp" alt="${esc(t.alt)}" width="780" height="1688" /></div></div>
    <main id="main">
      <section class="wrap ledger"><h2>${t.when}</h2>
        <table><thead><tr><th scope="col">What goes wrong</th><th scope="col">What happens with Sellaris</th></tr></thead><tbody>
          ${t.rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('\n          ')}
        </tbody></table></section>
      <section class="soft"><div class="wrap two"><h2>Also there when you need it</h2><div><ul class="plain">${t.also.map((x) => `<li>${x}</li>`).join('')}</ul>${planLine(t.plan)}</div></div></section>
      <section class="ask"><div class="wrap"><h2>Questions people ask</h2><div class="faq">
          ${asks(t.asks)}
        </div></div></section>
    </main>
<!--last-->`
}
const tradeList = () => Object.entries(TRADES).map(([k, t]) => `<a href="/for/${k}/"><img src="/img/${t.img}.webp" alt="" width="780" height="1688" loading="lazy" style="object-position: 0 ${t.crop}%" /><span><b>${t.link}</b><span>${t.text}</span></span></a>`).join('\n        ')
const otherTrades = () => `<ul class="plain">${Object.entries(TRADES).map(([k, t]) => `<li><a href="/for/${k}/">${t.link}</a></li>`).join('')}</ul>`
const featureList = () => FEATURES.map(([id, title, text, list]) => `<section id="${id}"><div><h2>${title}</h2><p>${text}</p></div><dl>${list.map(([name, words, key]) => `<div><dt>${name}</dt><dd>${words}</dd><dd class="from" data-from="${key || ''}">${key && opens(key).code !== 'free' ? upTo(opens(key)) : 'Free'}</dd></div>`).join('')}</dl></section>`).join('\n      ')
const featureIndex = () => FEATURES.map(([id, title]) => `<a href="#${id}">${title}</a>`).join('')
function compare() {
  const head = `<thead><tr><th scope="col">What you get</th>${plans.map((p) => `<th scope="col">${p.name}</th>`).join('')}</tr></thead>`
  const rows = FEATURES.map(([, title, , list]) => `<tbody><tr class="group"><th scope="colgroup" colspan="${plans.length + 1}">${title}</th></tr>${list.map(([name, , key]) => `<tr><th scope="row">${name}</th>${plans.map((p) => { const yes = !key || p.features.includes(key); const add = !yes && p[extra[key]]; return `<td class="${yes ? 'yes' : 'no'}" data-has="${key || ''}" data-of="${p.code}">${yes ? 'Yes' : add ? 'Extra' : 'No'}</td>` }).join('')}</tr>`).join('')}</tbody>`).join('')
  return `<div class="wide"><table class="compare"><caption class="sr">What each plan has</caption>${head}${rows}</table></div>`
}

// What Google, WhatsApp and others read about a page.
function head(page, html) {
  const url = SITE + page.path; const t = esc(page.title); const d = esc(page.text); const org = { '@type': 'Organization', '@id': `${SITE}/#us`, name: 'Sellaris', url: `${SITE}/`, logo: `${SITE}/apple-touch-icon.png`, email: about.email, telephone: about.phone, parentOrganization: { '@type': 'Organization', name: about.name }, contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: about.email, telephone: about.phone, areaServed: 'NG', availableLanguage: 'English' } }
  const graph = []
  const app = { '@type': 'SoftwareApplication', name: 'Sellaris', applicationCategory: 'BusinessApplication', operatingSystem: 'Web, Android, iOS, Windows, macOS', url: `${SITE}/`, description: page.text, publisher: { '@id': `${SITE}/#us` }, offers: plans.map((p) => ({ '@type': 'Offer', name: p.name, price: String(p.price), priceCurrency: 'NGN', url: `${SITE}/pricing/` })) }
  if (page.path === '/') graph.push(org, { '@type': 'WebSite', '@id': `${SITE}/#site`, name: 'Sellaris', url: `${SITE}/`, publisher: { '@id': `${SITE}/#us` }, inLanguage: 'en-NG' }, app)
  else {
    if (page.path === '/pricing/') graph.push(app)
    if (['/about/', '/contact/'].includes(page.path)) graph.push({ '@type': page.path === '/about/' ? 'AboutPage' : 'ContactPage', name: page.title, url, mainEntity: org })
    const steps = page.path.split('/').filter(Boolean); const names = { for: 'Your trade', ...Object.fromEntries(Object.entries(TRADES).map(([k, v]) => [k, v.link])) }
    graph.push({ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` }, ...steps.map((s, i) => ({ '@type': 'ListItem', position: i + 2, name: names[s] || page.short || page.title, item: `${SITE}/${steps.slice(0, i + 1).join('/')}/` }))] })
  }
  const qa = [...html.matchAll(/<details(?: open)?><summary>(.*?)<\/summary>(.*?)<\/details>/gs)].map(([, q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/href="\//g, `href="${SITE}/`) } }))
  if (qa.length) graph.push({ '@type': 'FAQPage', mainEntity: qa })
  return `    <title>${t}</title>
    <meta name="description" content="${d}" />
    <meta name="theme-color" content="#0F1117" />
    <link rel="canonical" href="${url}" />
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta property="og:type" content="website" /><meta property="og:site_name" content="Sellaris" /><meta property="og:locale" content="en_NG" />
    <meta property="og:url" content="${url}" /><meta property="og:title" content="${t}" /><meta property="og:description" content="${d}" />
    <meta property="og:image" content="${SITE}/share.png" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta property="og:image:alt" content="Sellaris" />
    <meta name="twitter:card" content="summary_large_image" />
    <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`
}
const reach = () => company().replace(/^<p>Sellaris is a product.*?<\/p>/, '')
const FILL = { reach, top: () => part('top'), bottom: () => part('bottom'), last: () => part('last'), links: () => part('links'), plans: () => part('plans'), company, compare, 'trade-list': tradeList, 'other-trades': otherTrades, 'feature-list': featureList, 'feature-index': featureIndex }

export function build(html) {
  let meta = /<!--head (\{.*?\})-->/.exec(html)?.[1]; meta = meta && JSON.parse(meta)
  const t = /<!--trade ([a-z]+)-->/.exec(html)?.[1]
  if (t) { meta = { path: `/for/${t}/`, title: TRADES[t].title, text: TRADES[t].text }; html = html.replace(/<!--trade [a-z]+-->/, () => trade(t)) }
  for (let i = 0; i < 4; i++) html = html.replace(/<!--([a-z-]+)-->/g, (all, name) => FILL[name]?.() ?? all)
  if (meta) html = html.replace(/<!--head(?: \{.*?\})?-->/, () => head(meta, html))
  return html.replaceAll('%RUN%', about.name ? `Sellaris is run by ${about.name}. ` : '').replaceAll('%BY%', about.name ? ` run by ${about.name}` : '')
}
export const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.map((p) => `  <url><loc>${SITE}/${p}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>`).join('\n')}\n</urlset>\n`
