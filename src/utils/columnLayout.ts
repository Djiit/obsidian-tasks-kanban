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
