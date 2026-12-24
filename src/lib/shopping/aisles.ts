/**
 * The aisles of a shop, in the order most people walk them: fresh things first
 * and frozen ones last. The names are short enough for the margin of a page.
 */
export const aisles = [
  { id: 'produce', name: 'Fruit & veg' },
  { id: 'bakery', name: 'Bakery' },
  { id: 'meat', name: 'Meat & fish' },
  { id: 'dairy', name: 'Dairy' },
  { id: 'chilled', name: 'Chilled' },
  { id: 'breakfast', name: 'Breakfast' },
  { id: 'cupboard', name: 'Cupboard' },
  { id: 'snacks', name: 'Snacks' },
  { id: 'drinks', name: 'Drinks' },
  { id: 'household', name: 'Household' },
  { id: 'toiletries', name: 'Toiletries' },
  { id: 'baby', name: 'Baby' },
  { id: 'pets', name: 'Pets' },
  { id: 'frozen', name: 'Frozen' },
  { id: 'other', name: 'Other' },
] as const
export type AisleId = (typeof aisles)[number]['id']
