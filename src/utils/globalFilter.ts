/**
 * The Tasks plugin's global filter settings, as exposed on its in-memory
 * settings object and persisted in its data.json.
 */
export interface GlobalFilterSettings {
  globalFilter: string;
  removeGlobalFilter: boolean;
}

/**
 * Escape a string so it can be used as part of a RegExp literally.
 * Ported from the Tasks plugin (its lib/RegExpTools.escapeRegExp) so the
 * board strips the filter exactly the way Tasks' own results do.
 */
function escapeRegExp(s: string): string {
  return s.replace(/([.*+?^${}()|[\]/\\])/g, "\\$1");
}

/**
 * Remove the global filter from a description, but only as a separate word
 * (preceded by the start of the string or a space, followed by the end or a
 * space), so nested tags such as #task/sub stay untouched. Ported from the
 * Tasks plugin's GlobalFilter.removeAsWordFrom.
 */
export function removeFilterAsWord(
  description: string,
  filter: string,
): string {
  if (filter === "") {
    return description;
  }

  const theRegExp = new RegExp(
    "(^|\\s)" + escapeRegExp(filter) + "($|\\s)",
    "ug",
  );

  if (description.search(theRegExp) > -1) {
    description = description
      .replace(theRegExp, "$1$2")
      .replace("  ", " ")
      .trim();
  }

  return description;
}

/**
 * The description to show on a card: the filter removed as a word when the
 * Tasks setting "Remove global filter from description" is on, unchanged
 * otherwise.
 */
export function applyGlobalFilter(
  description: string,
  settings: GlobalFilterSettings,
): string {
  if (!settings.removeGlobalFilter) {
    return description;
  }
  return removeFilterAsWord(description, settings.globalFilter);
}
