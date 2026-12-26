import { askedParts } from '../../drafts/progress.ts'
import type { AnnotatedArchitectureModel, ArchitectureDraft } from '../../types.ts'
import { placeKey, type Box, type Boxes } from './boxes.ts'
import { layMap } from './lay.ts'
import type { Places } from './layer.ts'

/** Rounds of laying after which the places held in every map tried so far. The first round is usually enough. */
const MOST_ROUNDS = 8

/** Whole cells between two corners. Adding zero turns the -0 of a small negative number into 0. */
const cellsBetween = (from: number, to: number): number => Math.round(to - from) + 0

/** All people share one island, and so do all external systems. Without a part of today on it, only drafts say where it stands. */
const isDraftedIsland = (box: Box): boolean => box.kind === 'island' && box.item.kind !== 'system' && !box.today

/** Where the parts of a draft stand on a map: cells from the corner of what each one stands on. */
function placesOn(map: Boxes, { parts }: ArchitectureDraft): Places {
  const boxes = new Map([...map.values()].map(box => [placeKey(box), box]))
  const own = askedParts(parts).flatMap(part => boxes.get(part.id) ?? [])
  const islands = new Set(own.map(box => box.holder!).filter(isDraftedIsland))
  return Object.fromEntries([...islands, ...own].map(box => {
    const { gx, gy } = box.holder!.item.rect
    return [placeKey(box), [cellsBetween(gx, box.item.rect.gx), cellsBetween(gy, box.item.rect.gy)]]
  }))
}

const isSame = (one: Places, other: Places): boolean => Object.keys(other).every(id => one[id]?.join() === other[id]!.join())

/**
 * The places of all parts of a draft on the map, for its page. Laying the map with them gives the same map again.
 * `arrival` is a part that a person puts down right now: its place in the draft is a wish, and the draft makes room for it.
 */
export function settledPlaces(world: AnnotatedArchitectureModel, draftId: string, arrival?: string): Places {
  const draft = world.drafts.find(candidate => candidate.id === draftId)!
  const laidWith = (places: Places, part?: string): Places => {
    const drafts = world.drafts.map(other => other === draft ? { ...draft, places } : other)
    return placesOn(layMap({ ...world, drafts }, part === undefined ? undefined : { draft: draftId, part }), draft)
  }
  let places = laidWith(draft.places, arrival)
  for (let round = 1; round < MOST_ROUNDS; round += 1) {
    const again = laidWith(places)
    if (isSame(places, again)) break
    places = again
  }
  return places
}
