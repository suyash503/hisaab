/** tint: the category's colour, used softly behind its icon and in the History breakdown. */
export const CATEGORIES = [
  { id: "groceries", label: "Groceries", emoji: "🛒", tint: "#22c55e", hint: "Milk, atta, vegetables…" },
  { id: "maintenance", label: "Maintenance", emoji: "🛠️", tint: "#f59e0b", hint: "Plumber, society charges…" },
  { id: "food", label: "Food & dining", emoji: "🍕", tint: "#f43f5e", hint: "Swiggy, Zomato, eating out…" },
  { id: "bills", label: "Bills", emoji: "💡", tint: "#eab308", hint: "Electricity, wifi, gas…" },
  { id: "household", label: "Household", emoji: "🧴", tint: "#06b6d4", hint: "Cleaning supplies, utensils…" },
  { id: "other", label: "Other", emoji: "📦", tint: "#8b5cf6", hint: "What was it for?" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];

export function categoryById(id: string) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}
