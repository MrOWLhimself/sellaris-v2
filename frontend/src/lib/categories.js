// Main categories and what is inside them. An old saved copy has no parent_id, so every category is a main one there.
export const mainsOf = (categories) => categories.filter((c) => !c.parent_id || !categories.some((p) => p.id === c.parent_id))
export const insideOf = (categories, id) => categories.filter((c) => c.parent_id && c.parent_id === id)
// Every main category followed by its own.
export const inTree = (categories) => mainsOf(categories).flatMap((m) => [m, ...insideOf(categories, m.id).map((c) => ({ ...c, main: m }))])
// Does an item in `itemCategory` belong under the chosen one? No choice means everything.
export const isUnder = (categories, chosen, itemCategory) => !chosen || itemCategory === chosen || categories.some((c) => c.id === itemCategory && c.parent_id === chosen)
