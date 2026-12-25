export const hoursBetween = (a, b) => (new Date(b) - new Date(a)) / 3600000
// For datetime-local inputs, which want local time without a zone.
export const toLocalInput = (d) => { if (!d) return ''; const x = new Date(d); return new Date(x - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16) }
