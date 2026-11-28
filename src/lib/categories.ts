export const CATEGORIES = [
  { id: "groceries", label: "Groceries", emoji: "🛒", hint: "Milk, atta, vegetables…" },
  { id: "maintenance", label: "Maintenance", emoji: "🛠️", hint: "Plumber, society charges…" },
  { id: "food", label: "Food & dining", emoji: "🍕", hint: "Swiggy, Zomato, eating out…" },
  { id: "bills", label: "Bills", emoji: "💡", hint: "Electricity, wifi, gas…" },
  { id: "household", label: "Household", emoji: "🧴", hint: "Cleaning supplies, utensils…" },
  { id: "other", label: "Other", emoji: "📦", hint: "What was it for?" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];

export function categoryById(id: string) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}
