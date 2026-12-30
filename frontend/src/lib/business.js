// One login can work in several businesses. This device remembers which one each person opened last.
const KEY = 'sellaris-business'
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
export const chosenBusiness = (userId) => read()[userId] || null
export const chooseBusiness = (userId, tenantId) => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), [userId]: tenantId })) } catch { /* storage blocked: the first business opens */ } }
// Every place where this person sells, so a sale kept without internet is sent whichever business is open.
export const sellingPlaces = (staff) => (staff.businesses || [{ id: staff.tenant_id, staffId: staff.id, sells: true }]).filter((b) => b.sells)
