// Items as the till shows them: sizes and colours sit inside their parent.
export function buildMenu(till) {
  const groupsOf = (id) => till.links.filter((l) => l.item_id === id).map((l) => till.groups.find((g) => g.id === l.group_id)).filter(Boolean)
  const unitsOf = (id) => (till.units || []).filter((u) => u.item_id === id).map((u) => ({ ...u, size: Number(u.size), price: Number(u.price) }))
  const children = new Map()
  for (const i of till.items) if (i.parent_item_id) children.set(i.parent_item_id, [...(children.get(i.parent_item_id) || []), i])
  return till.items.filter((i) => !i.parent_item_id).map((i) => {
    const kids = children.get(i.id) || []
    return { ...i, price: Number(i.price), hasVariants: kids.length > 0, groups: groupsOf(i.id), units: unitsOf(i.id), variants: kids.filter((k) => k.is_active).map((k) => ({ ...k, price: Number(k.price), units: unitsOf(k.id) })) }
  }).filter((i) => (i.hasVariants ? i.variants.length > 0 : i.is_active))
}
