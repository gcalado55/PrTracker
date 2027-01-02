// Horizontal clips preserve the original chest silhouette.
export const chestSections = [
  { key: 'upper_chest', top: 0, bottom: 98 },
  { key: 'mid_chest', top: 98, bottom: 111 },
  { key: 'lower_chest', top: 111, bottom: 462 },
] as const;

export function isChestSection(key: string): boolean {
  return chestSections.some(section => section.key === key);
}
