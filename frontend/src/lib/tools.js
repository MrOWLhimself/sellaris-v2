// Extra tools an owner can turn on. The names are kept in tenants.enabled_modules.
export const TOOLS = [
  ['expiry', 'Expiry dates and batches', 'For medicine, food and cosmetics. Stock that expires first is sold first, and expired stock is never sold.'],
  ['serials', 'Serial numbers and warranty', 'For phones and electronics. Know exactly which piece each customer bought, and how long its warranty lasts.'],
  ['quotes', 'Quotations and invoices', 'Send a price for work, let the customer accept it on their phone, then turn it into an invoice.'],
  ['jobs', 'Jobs', 'For tailors, repairs and other work. Give each job to a person, with measurements and a date it is due.'],
  ['deliveries', 'Deliveries and riders', 'Give orders to riders. Each rider gets their own page, and customers can follow their delivery.'],
  ['appointments', 'Appointments', 'For salons, spas and clinics. Book customers with your people, take bookings online and work out commission.'],
  ['rooms', 'Hotel rooms', 'Room bookings, check in and check out, one bill for each room, and cleaning.'],
  ['gift_cards', 'Gift cards', 'Sell a card worth any amount. The customer spends it bit by bit, and you always know what is still owed.'],
  ['rosters', 'Work timetable', 'Plan who works when. Staff see their shifts on their phones and can cover for each other.'],
  ['packs', 'Packs and cartons', 'Sell the same item as a single piece, a pack or a carton. Stock is counted in single pieces.'],
  ['combos', 'Combos', 'Sell several items together for one price, such as rice, chicken and a drink. Each part leaves your stock.'],
  ['wholesale', 'Trade prices and credit limits', 'Give a customer their own price list, and set the most they may owe you.'],
  ['instalments', 'Pay in parts', 'Let a customer pay for one sale weekly or monthly. You see who is late.'],
  ['reservations', 'Table reservations', 'Customers reserve a table from your website. You see the whole day in one place.'],
  ['pharmacy', 'Prescriptions', 'Keep a record of each prescription, NAFDAC numbers, and print labels that say how to take the medicine.'],
  ['hiring', 'Hiring', 'A page for your open jobs. People apply from their phones, and you follow each one until they start.'],
]
export const hasTool = (staff, key) => !!staff?.enabledModules?.includes(key)
export const appLink = (path) => `${window.location.origin}${window.location.pathname}#${path}`
