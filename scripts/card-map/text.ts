/**
 * The terminal cells a text takes. The card map counts one cell per character. A character a terminal draws two
 * cells wide, such as a CJK character or an emoji, would push the rest of its row one cell to the right.
 */
export const cellsOf = (value: string): number => [...value].length

/** A chip, a badge or a wire's words as they are written: the text with one blank cell on each side. */
export const padded = (text: string): string => ` ${text} `
