import { isReservedDocument } from './architecture-path.ts'

export function kebabCase(name: string): string {
  return name.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu)?.join('-') ?? ''
}

/** A part gets its id from its name, so a name needs a letter or a digit. */
export function givesId(name: string): boolean {
  return kebabCase(name) !== ''
}

/** Architecture identities use the same Unicode word format that new names receive. */
export function isArchitectureId(id: string): boolean {
  return id !== '' && id === kebabCase(id)
}

export function displayName(kebab: string): string {
  const words = kebab.split('-').filter(Boolean)
  if (words.length === 0) return kebab
  const [first, ...rest] = words
  return [first[0].toUpperCase() + first.slice(1), ...rest].join(' ')
}

export function oneLine(text: string): string {
  return text.trim().replace(/\s+/g, ' ')
}

/** The text a flag must carry; a missing or blank value names the flag. */
export function requireText(value: string | undefined, flag: string): string {
  if (value === undefined || value.trim().length === 0) throw new Error(`${flag} is required`)
  return value
}

/** IDs no element may take: a reserved document name, or the word the CLI reads as a relation address. */
export function isReservedId(id: string): boolean {
  return isReservedDocument(`${id}.md`) || id === 'relation'
}

/** The first of these ids that is free, or the last one with the first free number behind it, such as `api-checks-2`. */
export function firstFreeId(wishes: readonly string[], isFree: (id: string) => boolean): string {
  const wish = wishes.find(isFree)
  if (wish !== undefined) return wish
  let number = 2
  while (!isFree(`${wishes.at(-1)}-${number}`)) number++
  return `${wishes.at(-1)}-${number}`
}
