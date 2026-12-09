/** Narrowest width a column can be dragged to, in pixels. */
export const MIN_COLUMN_WIDTH = 160;
/** Widest width a column can be dragged to, in pixels. */
export const MAX_COLUMN_WIDTH = 1000;

/** Round a dragged column width to whole pixels within the allowed range. */
export function clampColumnWidth(width: number): number {
  return Math.min(
    MAX_COLUMN_WIDTH,
    Math.max(MIN_COLUMN_WIDTH, Math.round(width)),
  );
}

/** Where a dragged column lands relative to the column it is dropped on. */
export type DropPlace = "before" | "after";

/**
 * Move `movedId` next to `targetId` (before or after it). Returns a new array;
 * unknown ids and dropping a column on itself return the input unchanged.
 */
export function moveColumnId(
  ids: string[],
  movedId: string,
  targetId: string,
  place: DropPlace,
): string[] {
  if (
    movedId === targetId ||
    !ids.includes(movedId) ||
    !ids.includes(targetId)
  ) {
    return ids;
  }
  const rest = ids.filter((id) => id !== movedId);
  const at = rest.indexOf(targetId) + (place === "after" ? 1 : 0);
  return [...rest.slice(0, at), movedId, ...rest.slice(at)];
}

/**
 * Sort columns by a saved id order. Columns the order doesn't mention (e.g. a
 * status type added later) keep their relative order after the listed ones;
 * ids in the order that no longer exist are ignored.
 */
export function applyColumnOrder<T extends { id: string }>(
  columns: T[],
  order: string[],
): T[] {
  if (order.length === 0) {
    return columns;
  }
  const rank = new Map(order.map((id, i) => [id, i]));
  return columns
    .map((column, i) => ({ column, i }))
    .sort((a, b) => {
      const ra = rank.get(a.column.id) ?? order.length + a.i;
      const rb = rank.get(b.column.id) ?? order.length + b.i;
      return ra - rb;
    })
    .map(({ column }) => column);
}
