/*
 * One order of names for every machine. The browser lays the map out while a person draws, and the server does it for
 * the stored page. Sorted by the language of each machine, the two could draw the same page differently.
 */

const names = new Intl.Collator('en')
const numbered = new Intl.Collator('en', { numeric: true })

export function compareNames(left: string, right: string): number {
  return names.compare(left, right)
}

/** Puts `relationship:9` before `relationship:10`. */
export function compareNumbered(left: string, right: string): number {
  return numbered.compare(left, right)
}
