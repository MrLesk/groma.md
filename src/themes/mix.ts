/** `share` of the ink over the paper, from 0 to 1. Both colours are #rrggbb. */
export function mixColour(paper: string, ink: string, share: number): string {
  const channel = (colour: string, index: number) => Number.parseInt(colour.slice(index, index + 2), 16)
  const channels = [1, 3, 5].map(index => Math.round(channel(paper, index) * (1 - share) + channel(ink, index) * share)
    .toString(16).padStart(2, '0')).join('')
  return `#${channels}`
}
