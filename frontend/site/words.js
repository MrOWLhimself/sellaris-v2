// The words on the trade pages and the feature list. Every line describes something Sellaris really does today.
export const TRADES = {
  restaurants: {
    link: 'Restaurants and lounges', title: 'POS for restaurants, bars and lounges in Nigeria', text: 'Waitresses take orders on their phones, the bar and kitchen see them at once, and every naira collected at a table is confirmed before closing.',
    h1: 'Every plate and every bottle, paid for.', lead: 'Orders go straight from the table to the bar or kitchen. The money collected at each table waits for the cashier to confirm it.', plan: 'business', img: 'waitress', crop: 8, alt: 'A phone showing tables as coloured tiles, with an alert that Table 7 is ready',
    when: 'On a busy night', rows: [
      ['A waitress forgets an order, or shouts it to the wrong person.', 'She taps it at the table. Drinks show at the bar, food shows in the kitchen, and her phone calls her until she picks it up.'],
      ['Cash collected outside never reaches the drawer.', 'Each payment is listed under the name of the person who took it, until the cashier confirms it was handed in.'],
      ['A drink leaves the bar and nobody wrote it down.', 'The bar makes what is on the screen. Whatever leaves without an order shows up as missing when you count.'],
      ['You buy rice every week and cannot say where it went.', 'Give each dish a recipe. Selling one plate takes the right ingredients out of stock.'],
      ['Closing takes an hour of arguing.', 'One closing page shows each person’s sales, what is still unpaid and what the drawer should hold.']],
    also: ['Kitchen and bar screens', 'Tips and split bills', 'Allergy notes', 'Table reservations', 'A menu customers can order from', 'Combos', 'Riders and deliveries'],
    asks: [['Do my waitresses need their own phones?', 'They can use their own, or share one tablet and enter a PIN each. Every order still carries the name of the person who took it.'], ['Does table service work without internet?', 'The POS keeps selling without internet. Orders that travel from one phone to another need a connection, so keep a backup for busy nights.'], ['Can I use my own POS machine?', 'Yes. Keep the card machine you have. Your staff choose “card” and Sellaris records the payment.']] },
  shops: {
    link: 'Shops and supermarkets', title: 'POS and stock app for shops and supermarkets in Nigeria', text: 'Scan, sell and print. Know what is on the shelf, what is running low and what you made today, from a phone or a computer.',
    h1: 'Know what is on the shelf without counting it again.', lead: 'Scan with the phone’s camera or a barcode reader, take the money, and the shelf is already up to date.', plan: 'solo', img: 'shops', crop: 48, alt: 'The POS on a phone with rice, malt and soap added to an order',
    when: 'In a shop', rows: [
      ['Something finishes and you only hear about it from a customer.', 'Set the lowest number you are happy with. Sellaris tells you when an item reaches it.'],
      ['You buy in cartons and sell in pieces, and the numbers never agree.', 'Sell a piece, a pack or a carton of the same item. Stock is always counted in pieces.'],
      ['Half of your goods have no barcode.', 'Print your own barcode stickers and shelf prices on ordinary label paper.'],
      ['The network goes in the middle of a queue.', 'The POS keeps selling. The sales are sent when the internet returns, once each.'],
      ['Prices went up and you are still selling at the old cost.', 'Cost follows what you really paid at each delivery, so you can see which items no longer earn.']],
    also: ['Sizes and colours', 'Expiry dates', 'Serial numbers and warranty', 'Exchanges', 'Loyalty points', 'Gift cards', 'A second screen for the customer', 'An online shop'],
    asks: [['Do I need a special machine?', 'No. A phone is enough to start. You can add a receipt printer and a barcode reader when you want them.'], ['I have hundreds of items. Must I type them all?', 'No. Import them from a spreadsheet, or from a Loyverse export.'], ['Can I run two shops?', 'Yes. Business covers two stores, and you can add more. Each store has its own stock, and you can move goods between them.']] },
  pharmacies: {
    link: 'Pharmacies', title: 'Pharmacy POS with expiry dates and prescriptions, Nigeria', text: 'Medicine that expires first is sold first, expired stock cannot be sold, and each prescription is kept with the sale.',
    h1: 'No expired medicine leaves your counter.', lead: 'Sellaris knows each batch and its date. It sells the one that expires first, and refuses the one that has expired.', plan: 'solo', img: 'pharmacies', crop: 62, alt: 'A list of medicines that expire within 90 days, with batch numbers and dates',
    when: 'At the counter', rows: [
      ['You find expired stock after it has already cost you.', 'See what expires in the next 90 days while there is still time to sell it or return it.'],
      ['Someone sells the new batch and leaves the old one behind.', 'The batch that expires first always goes first, by itself.'],
      ['A prescription medicine is sold and nothing is written down.', 'Mark an item “needs a prescription”. The POS asks for the patient, the doctor and the details before it can be sold.'],
      ['The patient gets home and forgets how to take it.', 'Print a label with how much, how often and for how long.'],
      ['An inspector asks where a batch went.', 'Each batch keeps its number, its date, and the sales it left in.']],
    also: ['NAFDAC numbers', 'Packs, cards and single tablets', 'Suppliers and purchase orders', 'Low stock alerts', 'Barcode stickers', 'Customer accounts'],
    asks: [['Does Sellaris check if two medicines are safe together?', 'No. It keeps records and dates. Advice to the patient stays with your pharmacist.'], ['Can I sell a card or a single tablet from a pack?', 'Yes. Set how many are in a pack. Stock is counted in the smallest piece.'], ['Who can see the prescriptions?', 'Only the people you allow. Each member of staff has a role, and you choose what it opens.']] },
  salons: {
    link: 'Salons and spas', title: 'Booking and POS app for salons, spas and barbers in Nigeria', text: 'Take bookings online, know who is free, collect deposits, and work out each person’s commission without a notebook.',
    h1: 'A full chair, and nobody arguing about commission.', lead: 'Customers book from your link, you see the whole day, and each person’s share is worked out from what they really did.', plan: 'solo', img: 'salons', crop: 68, alt: 'A day of four bookings, each with a time, a service and who will do it',
    when: 'In a salon', rows: [
      ['Two customers arrive for the same person at the same time.', 'Sellaris will not let one person be booked twice for the same hour.'],
      ['Someone books and never comes.', 'Ask for a deposit. If they do not show up, you decide whether to keep it.'],
      ['Commission day ends in a quarrel.', 'Set each person’s percentage. The report shows every job they did and what they are owed.'],
      ['Regular customers get the same price as strangers.', 'Sell packages and memberships. Sellaris counts what has been used and what is left.'],
      ['The extensions finish in the middle of a style.', 'Products you use and sell are counted like any stock, with a warning before they run out.']],
    also: ['Online booking page', 'Birthday messages', 'Gift cards', 'Loyalty points', 'Staff timetable', 'Your own website'],
    asks: [['Can customers book without calling?', 'Yes. Share your link. They choose the service, the person and a free time.'], ['Can one booking have several services?', 'Yes. Add as many as they need, and the time is worked out for you.'], ['Does it send reminders?', 'It can send messages to customers who have agreed to get them, once your message service is connected.']] },
  hotels: {
    link: 'Hotels', title: 'Hotel, bar and restaurant in one system, Nigeria', text: 'Rooms, restaurant, bar and laundry on one bill. The front desk uses HotelPass, which is free and linked to Sellaris.',
    h1: 'One guest, one bill, from the room to the bar.', lead: 'What a guest eats, drinks or sends to the laundry goes to their room, and the front desk sees it at once.', plan: 'business', img: 'hotels', crop: 95, alt: 'Today’s arrivals, and rooms 101 to 104 with the guests staying in them',
    when: 'In a hotel', rows: [
      ['A guest checks out before the bar sends the bill.', 'Anything charged to the room is on the bill straight away, not in a book at the bar.'],
      ['The front desk and the restaurant each have their own numbers.', 'Room money and restaurant money meet in the same report, and each stays separate inside it.'],
      ['Nobody knows if room 204 is clean.', 'Housekeeping marks a room ready on a phone, and the front desk sees it.'],
      ['Two people sell the last room.', 'A room cannot be sold twice for the same night.'],
      ['The owner is in another city.', 'See rooms, bar and kitchen from your phone, and approve what needs you.']],
    also: ['HotelPass front desk', 'Restaurant and bar', 'Laundry and extras', 'Online booking', 'Housekeeping', 'Staff and payroll'],
    asks: [['What is HotelPass?', 'It is the front desk app from the same company, for bookings, check in and check out. It is free, and it links to your Sellaris account.'], ['I have only a few rooms. Do I need HotelPass?', 'No. Sellaris has its own simple rooms page for small places.'], ['Can the bar sell to people who are not staying?', 'Yes. They pay at the bar as usual. Only guests in a room can charge it to the room.']] },
  wholesalers: {
    link: 'Wholesalers', title: 'Stock, credit and invoice app for wholesalers in Nigeria', text: 'Give each buyer their own price, set the most they may owe, and know who is late before you load the next truck.',
    h1: 'Give credit without losing sleep.', lead: 'Each buyer has their price and their limit. When they reach it, Sellaris refuses the next sale on credit.', plan: 'business', img: 'wholesalers', crop: 52, alt: 'A price list for distributors, with its own price for malt, water and tin tomato',
    when: 'In the warehouse', rows: [
      ['Every salesperson gives a different price.', 'Make price lists. Choose the customer, and the right price comes up by itself.'],
      ['A buyer owes more than you knew.', 'Set a limit for each buyer. See who owes, how much, and for how long.'],
      ['The quotation, the invoice and the delivery do not match.', 'Turn the quotation into an invoice in one step. The goods leave stock from the same record.'],
      ['Cartons come in, pieces go out, and the count is wrong.', 'Buy and sell in cartons, packs or pieces. The stock is one number.'],
      ['Goods go out and you wait for a call.', 'Give the order to a rider. You and the customer can follow it, and the cash the rider brings back is recorded.']],
    also: ['Paying in parts', 'Purchase orders', 'Several stores and transfers', 'Invoices to many customers at once', 'Dollars and pounds', 'Balance sheet'],
    asks: [['Can a customer pay an invoice bit by bit?', 'Yes. Each payment is recorded against it, and you always see what is left.'], ['Can I send an invoice by WhatsApp?', 'Yes. Send a link. The customer opens it on their phone, and it can also be printed.'], ['Will it work with my accountant?', 'Give your accountant their own login. They see the books and nothing else you did not allow.']] },
}
// [title, words, the part of a plan that opens it. Nothing means it is in Free.]
export const FEATURES = [
  ['sell', 'Sell', 'Fast enough for a queue, and it does not stop when the network does.', [
    ['POS on any device', 'A phone, a tablet or a computer. Nothing to buy first.'], ['Selling without internet', 'Sales are saved on the device and sent once each when you are back online.'], ['Receipts', 'Print them, or send them by WhatsApp or email.'], ['Barcodes', 'Scan with the camera or a reader, and print stickers for goods without one.'],
    ['Packs and cartons', 'Sell a piece, a pack or a carton of the same item.', 'packs'], ['Selling on credit', 'See who owes you, how much and for how long.', 'credit'], ['Combos', 'Several items for one price. Each one leaves your stock.', 'combos'], ['Paying in parts', 'Weekly or monthly, with a list of who is late.', 'instalments'], ['Trade prices and limits', 'Own prices for some customers, and the most each may owe.', 'wholesale']]],
  ['tables', 'Tables, bar and kitchen', 'For places where the person who sells is not the person who cooks.', [
    ['Orders from the table', 'Waitresses use their own phone or share a tablet with a PIN each.', 'tables'], ['Bar and kitchen screens', 'Drinks and food go to the right place, with a sound until someone answers.', 'tables'], ['Table money, confirmed', 'The cashier confirms what each person hands in.', 'tables'], ['Table reservations', 'Customers reserve from your website.', 'reservations'], ['Deliveries and riders', 'A page for each rider, and a link the customer can follow.', 'deliveries']]],
  ['stock', 'Stock', 'What you have, what it cost, and what is about to finish.', [
    ['Items and low stock alerts', 'Sizes, colours, pictures and a warning before you run out.'], ['Expiry dates', 'What expires first is sold first. Expired stock is refused.', 'expiry'], ['Serial numbers and warranty', 'Know which piece each customer bought.', 'serials'], ['Suppliers and purchase orders', 'Order, receive, and pay the supplier’s bill.', 'stock'], ['Counts and recipes', 'Count the shelf, and let each dish use its own ingredients.', 'stock']]],
  ['money', 'Money', 'Sales are not profit. Sellaris shows you both.', [
    ['Sales reports', 'By day, item, person and payment type. Free shows the last 30 days.'], ['Shifts and the cash drawer', 'Cash is checked against what should be there. A shortage needs a manager.'], ['Expenses', 'With a photo of each receipt.', 'expenses'], ['Quotations and invoices', 'The customer accepts on their phone. Invoices can repeat by themselves.', 'quotes'], ['Bookkeeping', 'Profit and loss, balance sheet, budgets, equipment and bank check.', 'accounts'], ['Other currencies', 'Quotations and invoices in dollars, pounds and more.', 'currencies']]],
  ['staff', 'Staff', 'Everyone signs in as themselves and sees only their own work.', [
    ['Roles', 'Cashier, waitress, kitchen, manager, or one you make yourself.'], ['Approvals', 'Refunds, discounts and shortages wait for the person you choose.'], ['Clock in and leave', 'With a fingerprint, and only at the store if you want.', 'team'], ['Work timetable', 'Staff see their shifts on their phones.', 'rosters'], ['Tasks and queries', 'Give work, and keep a fair record when something goes wrong.', 'staff_work'], ['Payroll', 'Salaries, PAYE, pension, payslips and staff loans.', 'payroll'], ['Hiring', 'A page for open jobs, from application to first day.', 'hiring']]],
  ['customers', 'Customers and your website', 'Be easy to find, and give people a reason to return.', [
    ['A website and online orders', 'Choose a design. Customers order from their phone.'], ['QR codes', 'For your menu, your tables or your window.'], ['Loyalty points', 'Customers earn as they buy.'], ['Jobs', 'For tailors, repairs and other work, with a date it is due.', 'jobs'], ['Appointments', 'Bookings, deposits, packages and commission.', 'appointments'], ['Gift cards', 'Spent bit by bit, and you know what is still owed.', 'gift_cards'], ['Messages to customers', 'Offers and birthdays, to people who agreed to them.', 'messages'], ['Premium website designs', 'Six designs made to stand apart.', 'premium_site']]],
  ['more', 'Hotels and other software', 'For when the business is bigger than one counter.', [
    ['HotelPass front desk', 'Bookings, check in and check out, linked to your bar and restaurant.'], ['A simple rooms page', 'For small places that do not need a full front desk.', 'rooms'], ['Several stores', 'Each with its own stock, and transfers between them. Business has two and Pro has five.', 'stock'], ['Connect other software', 'A web API with keys you control.', 'api']]],
]
