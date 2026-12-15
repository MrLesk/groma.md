// Commander suggests a command for a mistyped subcommand, as in `groma project lst`, but does not export that rule
// (commander/lib/suggestSimilar.js). This file reproduces it so a mistyped top-level command gets the same hint.

/** A suggested command is at most this many edits away from the mistyped word. */
const maxEdits = 3

/** The share of the longer word that a suggestion leaves unedited must be above this. */
const minSimilarity = 0.4

/**
 * Optimal string alignment distance: the fewest single-letter insertions, deletions, replacements and swaps of two
 * neighbouring letters that turn `from` into `to`, with no letter edited twice.
 */
function editDistance(from: string, to: string): number {
  // distances[i][j] is the distance from the first i letters of `from` to the first j letters of `to`.
  const distances = Array.from({ length: from.length + 1 }, (_, i) => [i])
  for (let j = 1; j <= to.length; j++) distances[0][j] = j
  for (let i = 1; i <= from.length; i++) {
    for (let j = 1; j <= to.length; j++) {
      const deletion = distances[i - 1][j] + 1
      const insertion = distances[i][j - 1] + 1
      const replacement = distances[i - 1][j - 1] + (from[i - 1] === to[j - 1] ? 0 : 1)
      distances[i][j] = Math.min(deletion, insertion, replacement)
      const swapped = i > 1 && j > 1 && from[i - 1] === to[j - 2] && from[i - 2] === to[j - 1]
      if (swapped) distances[i][j] = Math.min(distances[i][j], distances[i - 2][j - 2] + 1)
    }
  }
  return distances[from.length][to.length]
}

function similarEnough(word: string, name: string, edits: number): boolean {
  const longer = Math.max(word.length, name.length)
  return (longer - edits) / longer > minSimilarity
}

/**
 * Commander's hint for an unknown command: every name the fewest edits away, within the two limits above, in
 * alphabetical order. One-letter names are never suggested. Empty when no name qualifies.
 */
export function commanderSuggestion(word: string, commandNames: readonly string[]): string {
  let closest: string[] = []
  let fewestEdits = maxEdits
  for (const name of commandNames) {
    if (name.length <= 1) continue
    const edits = editDistance(word, name)
    if (edits > fewestEdits || !similarEnough(word, name, edits)) continue
    if (edits < fewestEdits) closest = []
    closest.push(name)
    fewestEdits = edits
  }
  closest.sort((a, b) => a.localeCompare(b))
  if (closest.length > 1) return `\n(Did you mean one of ${closest.join(', ')}?)`
  if (closest.length === 1) return `\n(Did you mean ${closest[0]}?)`
  return ''
}
