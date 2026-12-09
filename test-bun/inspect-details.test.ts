import { expect, test } from 'bun:test'
import { inspectDetails } from '../src/viewers/web/organisms/details.ts'

import type {
  ArchitectureWorld,
  Bounds,
  C4Kind,
  WorldElement,
} from '../src/types.ts'
import { pairDescriptions } from '../src/viewers/relationship-text.ts'
import { relationshipPairsFixtureRoot, terminalModel } from './helpers.ts'

function element(
  id: string,
  kind: C4Kind,
  parent: string | null,
  children: string[],
  extra: Partial<WorldElement> = {},
): WorldElement {
  const bounds: Bounds = extra.bounds ?? { x: 0, y: 0, width: 10, height: 10 }
  return {
    representationId: id,
    id,
    kind,
    title: extra.title ?? id,
    overview: extra.overview ?? '',
    parent,
    children,
    external: extra.external ?? false,
    ...(extra.technology === undefined ? {} : { technology: extra.technology }),
    code: extra.code ?? [],
    ...(extra.movable === undefined ? {} : { movable: extra.movable }),
    origin: extra.origin ?? 'observed',
    bounds,
  }
}

function world(): ArchitectureWorld {
  return {
    bounds: { x: 0, y: 0, width: 100, height: 40 },
    groups: [],
    flows: [],
    elements: [
      element('groma', 'system', null, ['core', 'web'], {
        overview: 'this repo',
        bounds: { x: 20, y: 0, width: 60, height: 40 },
      }),
      element('git', 'system', null, [], {
        external: true,
        bounds: { x: 90, y: 10, width: 10, height: 10 },
      }),
      element('core', 'container', 'groma', ['layout'], {
        bounds: { x: 24, y: 8, width: 20, height: 24 },
      }),
      element('web', 'container', 'groma', [], {
        technology: 'Three.js, Bun serve',
        bounds: { x: 50, y: 8, width: 20, height: 24 },
      }),
      element('layout', 'component', 'core', [], {
        code: [{ scanner: 'typescript', file: 'src/world-layout.ts', symbol: 'layoutWorld' }],
        bounds: { x: 26, y: 12, width: 12, height: 8 },
      }),
    ],
    relationships: [
      {
        id: 'r1',
        source: 'layout',
        target: 'web',
        description: 'supplies positions',
        technology: '',
        origin: 'observed',
        route: [],
        label: null,
      },
    ],
  }
}

test.concurrent('details list children, promoted peers, and files', () => {
  const fixture = world()
  const groma = inspectDetails(fixture.elements[0]!, fixture)
  expect(groma.origin).toBe('observed')
  expect(groma.children.map(child => child.id)).toEqual(['core', 'web'])
  expect(groma.relationships).toEqual([])

  const core = inspectDetails(fixture.elements[2]!, fixture)
  const outgoing = core.relationships[0]!
  expect(outgoing.source.representationId).toBe(core.id)
  expect(outgoing.target.representationId).toBe('web')
  expect(outgoing.relationships[0]!.source.representationId).toBe('layout')

  const web = inspectDetails(fixture.elements[3]!, fixture)
  const incoming = web.relationships[0]!
  expect(incoming.source.representationId).toBe(core.id)
  expect(incoming.target.representationId).toBe(web.id)
  expect(incoming.relationships[0]!.id).toBe(outgoing.relationships[0]!.id)

})

test.concurrent('details list a combined pair once with its exact relationships and distinct descriptions', async () => {
  const model = await terminalModel(relationshipPairsFixtureRoot)
  const site = inspectDetails(model.elements.find(element => element.id === 'site')!, model)
  const ends = (item: { source: { representationId: string }; target: { representationId: string } }) =>
    `${item.source.representationId}>${item.target.representationId}`
  expect(site.relationships.map(ends).sort()).toEqual(['backend>site', 'site>backend'])
  const toBackend = site.relationships.find(pair => ends(pair) === 'site>backend')!
  expect(toBackend.relationships.map(ends).sort()).toEqual(['speakers>people', 'talks>people', 'talks>sessions'])
  expect(pairDescriptions(toBackend)).toHaveLength(2)
})

test.concurrent('the details pane offers Remove only where the verb would succeed', () => {
  const fixture: ArchitectureWorld = {
    bounds: { x: 0, y: 0, width: 40, height: 20 },
    groups: [],
    flows: [],
    elements: [
      element('ann', 'actor', null, []),
      element('vault', 'system', null, [], { external: true }),
      element('shop', 'system', null, ['api']),
      element('api', 'container', 'shop', ['bins']),
      element('bins', 'component', 'api', [], { origin: 'draft' }),
    ],
    relationships: [{
      id: 'ann-vault',
      source: 'ann',
      target: 'vault',
      description: 'pays',
      technology: '',
      origin: 'observed',
      route: [],
      label: null,
    }],
  }
  const removable = (id: string) =>
    inspectDetails(fixture.elements.find(element => element.id === id)!, fixture).removable
  expect(removable('ann')).toBe(true)
  expect(removable('bins')).toBe(true)
  expect(removable('vault')).toBe(false)
  expect(removable('shop')).toBe(false)
})

test.concurrent('the details pane marks draft containers and systems as matched once a descendant is scanned or stable', () => {
  const fixture: ArchitectureWorld = {
    bounds: { x: 0, y: 0, width: 40, height: 20 },
    groups: [],
    flows: [],
    elements: [
      element('payments', 'system', null, ['web-app', 'empty-worker'], { origin: 'draft' }),
      element('web-app', 'container', 'payments', ['page'], { origin: 'draft' }),
      element('page', 'component', 'web-app', [], {
        origin: 'draft',
        code: [{ scanner: 'typescript', file: 'src/app/page.tsx' }],
      }),
      element('empty-worker', 'container', 'payments', ['planned-job'], { origin: 'draft' }),
      element('planned-job', 'component', 'empty-worker', [], { origin: 'draft' }),
      element('ops-system', 'system', null, ['ops-console'], { origin: 'draft' }),
      element('ops-console', 'container', 'ops-system', ['manual-step'], { origin: 'draft' }),
      element('manual-step', 'component', 'ops-console', [], { origin: 'virtual' }),
    ],
    relationships: [],
  }
  const matched = (id: string) =>
    inspectDetails(fixture.elements.find(candidate => candidate.id === id)!, fixture).matchedGhost

  expect(matched('payments')).toBe(true)
  expect(matched('web-app')).toBe(true)
  expect(matched('page')).toBe(true)
  expect(matched('empty-worker')).toBe(false)
  expect(matched('planned-job')).toBe(false)
  expect(matched('ops-system')).toBe(true)
  expect(matched('ops-console')).toBe(true)
  expect(matched('manual-step')).toBe(false)
})
