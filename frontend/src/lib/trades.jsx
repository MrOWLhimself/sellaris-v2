// The kinds of business people choose from at sign-up, each with its own small drawing.
const D = 'var(--brand-deep)'; const B = 'var(--brand)'; const M = '#6EE7B7'; const W = '#fff'; const K = '#052e22'
const s = (d, stroke = K, w = 3) => <path d={d} fill="none" stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
const p = (d, fill) => <path d={d} fill={fill} />
const r = (x, y, w, h, fill, rx = 2) => <rect x={x} y={y} width={w} height={h} rx={rx} fill={fill} />
const c = (x, y, q, fill) => <circle cx={x} cy={y} r={q} fill={fill} />
const ART = {
  retail: <>{r(14, 30, 52, 36, W)}{p('M10 30l6-16h48l6 16a7.5 7.5 0 0 1-15 0 7.5 7.5 0 0 1-15 0 7.5 7.5 0 0 1-15 0 7.5 7.5 0 0 1-15 0z', B)}{p('M25 30l3-16h12v16a7.5 7.5 0 0 1-15 0zM55 30l-3-16h12l6 16a7.5 7.5 0 0 1-15 0z', M)}{r(21, 44, 15, 22, D)}{r(43, 44, 17, 13, M)}</>,
  supermarket: <>{s('M8 14h9l9 36h34', K, 4)}{p('M20 21h50l-7 23H26z', B)}{s('M33 21l3 23M46 21v23M58 21l-4 23', W, 2.5)}{c(31, 60, 6, K)}{c(55, 60, 6, K)}{c(31, 60, 2, W)}{c(55, 60, 2, W)}</>,
  restaurant: <>{c(40, 42, 24, W)}{c(40, 42, 16, M)}{p('M28 44a12 12 0 0 1 24 0z', B)}{c(35, 37, 2.6, D)}{c(44, 36, 2.6, D)}{s('M9 18v14M13 18v14M5 18v10q0 6 4 6t4-6M9 34v32M71 66V18q-7 8-6 24h6', K, 2.6)}</>,
  food: <>{p('M16 34h48l-5 32H21z', W)}{p('M16 34h48l-1.600 10H17.600z', B)}{p('M20 34q-3-14 9-15 4-9 14-6 10-4 13 6 8 4 4 15z', M)}{c(32, 27, 3, D)}{c(45, 23, 3, D)}{c(52, 30, 2.500, D)}{s('M30 52h20', D)}</>,
  bar_lounge: <>{p('M12 16h38L31 40z', W)}{p('M18 23h26L31 40z', B)}{s('M31 40v24M20 66h22', K, 3.500)}{s('M36 25l9-15', K, 2.500)}{c(27, 26, 4, M)}{p('M55 30h13v32a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5zM59 14h5v12l4 6H55l4-6z', D)}{r(55, 42, 13, 11, M, 0)}</>,
  hotel: <>{r(8, 22, 7, 44, K)}{r(8, 46, 64, 12, B)}{r(65, 46, 7, 20, K)}{r(18, 35, 17, 12, W, 4)}{p('M36 47V38a5 5 0 0 1 5-5h19a12 12 0 0 1 12 12v2z', M)}{c(56, 17, 7, D)}{c(60, 15, 6, 'var(--tile)')}</>,
  salon: <>{s('M24 18l28 36M56 18L28 54', K, 4)}{c(23, 60, 8, B)}{c(57, 60, 8, B)}{c(23, 60, 3.500, 'var(--tile)')}{c(57, 60, 3.500, 'var(--tile)')}{c(40, 38, 2.600, M)}{p('M64 12l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM12 26l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z', D)}</>,
  pharmacy: <>{r(16, 24, 34, 42, W, 6)}{r(19, 13, 28, 11, D, 3)}{r(16, 34, 34, 21, B, 0)}{p('M30 38h6v4h4v6h-4v4h-6v-4h-4v-6h4z', W)}<g transform="rotate(-38 61 52)">{r(52, 46, 20, 11, M, 5.500)}{p('M62 46h4.500a5.500 5.500 0 0 1 0 11H62z', K)}</g></>,
  fashion: <>{s('M40 16q0-5 4-5t4 4q0 3-8 7', K, 2.600)}{p('M40 21l13 5 5 14-8 3-2-5 9 28H23l9-28-2 5-8-3 5-14z', B)}{p('M35 38h10l1.500 5h-13z', W)}{p('M28.500 52h23l2 6H26.500z', M)}</>,
  electronics: <>{r(12, 20, 44, 32, K, 4)}{r(16, 24, 36, 24, M)}{p('M6 54h56l-4 7H10z', D)}{r(50, 28, 21, 38, K, 5)}{r(53, 33, 15, 26, B)}{c(60.500, 62.500, 1.800, W)}</>,
  wholesale: <>{r(10, 40, 28, 26, B)}{r(42, 40, 28, 26, D)}{r(26, 12, 28, 26, M)}{r(20, 40, 8, 9, W, 0)}{r(52, 40, 8, 9, W, 0)}{r(36, 12, 8, 9, W, 0)}</>,
  services: <>{s('M30 25v-6a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v6', K, 4)}{r(10, 25, 60, 40, B, 5)}{p('M10 41q30 14 60 0v-11a5 5 0 0 0-5-5H15a5 5 0 0 0-5 5z', D)}{r(35, 41, 10, 9, M)}</>,
  other: <>{p('M12 14h26l30 29-25 25-31-29z', B)}{c(23, 25, 4.500, 'var(--tile)')}{s('M36 32l14 14M30 39l12 12', W)}</>,
}
export const TRADES = [
  ['retail', 'Shop', 'Provisions, gifts, cosmetics'], ['supermarket', 'Supermarket', 'Many items, cartons and dates'], ['restaurant', 'Restaurant', 'Tables, kitchen and menu'], ['food', 'Food and bakery', 'Takeaway, cakes, deliveries'],
  ['bar_lounge', 'Bar and lounge', 'Drinks, tables, waitresses'], ['hotel', 'Hotel', 'Rooms, bar and kitchen'], ['salon', 'Salon and beauty', 'Bookings and commission'], ['pharmacy', 'Pharmacy', 'Expiry dates, prescriptions'],
  ['fashion', 'Fashion', 'Clothes, shoes, tailoring'], ['electronics', 'Phones and gadgets', 'Serial numbers, warranty'], ['wholesale', 'Wholesale', 'Trade prices and credit'], ['services', 'Services', 'Quotes, invoices, jobs'], ['other', 'Something else', 'Start simple, add as you go'],
]
export const TradeArt = ({ type, className = '' }) => <svg viewBox="0 0 80 80" aria-hidden="true" className={className}>{ART[type] || ART.other}</svg>
