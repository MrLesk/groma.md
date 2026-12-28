import path from 'node:path'
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

import { buildArchitectureModel } from '../src/architecture-model.ts'
import { architectureElementPath } from '../src/architecture-path.ts'
import { loadArchitecture } from '../src/architecture-reader.ts'
import { renderArchitectureDocument, writeDocument } from '../src/markdown-emitter.ts'
import { kebabCase } from '../src/naming.ts'
import { measuredSheetScene } from '../src/sheet/scene.ts'
import type { SheetScene } from '../src/sheet/types.ts'
import type { TerminalViewModel } from '../src/viewers/tui/model.ts'
import type {
  AnnotatedArchitectureModel,
  AnnotatedGroup,
  ArchitectureWorld,
  ArchitectureFlow,
  Bounds,
  C4Kind,
  WorldElement,
  WorldRelationship,
} from '../src/types.ts'

export const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
)
/** Makes `folder` a superproject that mounts `projects`, given relative to it, in its groma/config.json. */
export async function mountProjects(folder: string, projects: readonly string[]): Promise<void> {
  await mkdir(path.join(folder, 'groma'), { recursive: true })
  await writeFile(path.join(folder, 'groma/config.json'), JSON.stringify({ projects }))
}

/** Stores a part that exists, as a scan would leave it, and returns its ID. */
export async function storeElement(
  root: string, { kind, name, parent, overview = '' }: { kind: 'system' | 'container' | 'component'; name: string; parent?: string; overview?: string },
): Promise<string> {
  const { elements } = buildArchitectureModel((await loadArchitecture(root)).documents)
  const parentSourceFilename = elements.find(element => element.id === parent)?.sourceFilename
  const id = kebabCase(name)
  const filename = architectureElementPath({ root: 'groma', kind, id, ...(parentSourceFilename === undefined ? {} : { parentSourceFilename }) })
  await writeDocument(root, filename, renderArchitectureDocument({ id, kind, name, overview, ...(parent === undefined ? {} : { parent }) }))
  return id
}

/** Even architecture reads create a project lock, so keep them out of shared fixture sources. */
export async function withFixture<T>(source: string, read: (root: string) => Promise<T>): Promise<T> {
  const root = await mkdtemp(path.join(tmpdir(), 'groma-fixture-'))
  try {
    await cp(source, root, { recursive: true })
    return await read(root)
  } finally { await rm(root, { recursive: true, force: true }) }
}

export const okfFixtureRoot = path.join(repositoryRoot, 'test', 'fixtures', 'validate')
export const containersFixtureRoot = path.join(
  repositoryRoot,
  'test',
  'fixtures',
  'containers-view',
)
/** A minimum world with actors, three levels, and an external system. */
export const viewerFixtureRoot = path.join(
  repositoryRoot,
  'test',
  'fixtures',
  'viewer-view',
)
/** Two systems whose components call each other in both directions. */
export const relationshipPairsFixtureRoot = path.join(repositoryRoot, 'test', 'fixtures', 'relationship-pairs')
/** The generated large world: four systems, twenty containers, three hundred components. */
export const largeWorldFixtureRoot = path.join(repositoryRoot, 'test', 'fixtures', 'large-world')
/** Upper-band product world authored from OpenClaw docs, not its old scanner dump. */
export const openclawFixtureRoot = path.join(
  repositoryRoot,
  'test',
  'fixtures',
  'openclaw-view',
)

export { loadTerminalModel as terminalModel } from '../src/view-host.ts'

/** A terminal of an ordinary size, for the tests that do not depend on it. */
export const SCREEN = { width: 120, height: 36 }

export function box(
  id: string,
  kind: C4Kind,
  bounds: Bounds,
  extra: Partial<WorldElement> = {},
): WorldElement {
  return {
    representationId: extra.representationId ?? `observed:${id}`,
    id,
    kind,
    title: extra.title ?? id,
    overview: extra.overview ?? '',
    parent: extra.parent ?? null,
    children: extra.children ?? [],
    external: extra.external ?? false,
    ...(extra.group === undefined ? {} : { group: extra.group }),
    ...(extra.technology === undefined ? {} : { technology: extra.technology }),
    code: extra.code ?? [],
    origin: extra.origin ?? 'observed',
    bounds,
  }
}

export function navigationWorld(): ArchitectureWorld & TerminalViewModel {
  const cleft = box('cleft', 'container', { x: 24, y: 6, width: 18, height: 18 }, {
    parent: 'observed:alpha',
    children: ['observed:pleft', 'observed:pmid'],
  })
  const cright = box('cright', 'container', { x: 50, y: 6, width: 18, height: 18 }, {
    parent: 'observed:alpha',
    children: ['observed:pright'],
  })
  const cfar = box('cfar', 'container', { x: 94, y: 6, width: 18, height: 18 }, {
    parent: 'observed:zeta',
    children: ['observed:pfar'],
  })
  const world = {
    flows: [],
    drafts: [],
    bounds: { x: 0, y: 0, width: 180, height: 70 },
    relationships: [],
    groups: [],
    elements: [
      box('zeta', 'system', { x: 90, y: 0, width: 40, height: 36 }, {
        children: ['observed:cfar'],
      }),
      box('ext', 'system', { x: 150, y: 6, width: 20, height: 20 }, { external: true }),
      box('empty', 'system', { x: 150, y: 40, width: 18, height: 18 }),
      box('alpha', 'system', { x: 20, y: 0, width: 56, height: 40 }, {
        children: ['observed:cleft', 'observed:cright'],
      }),
      box('ann', 'actor', { x: 0, y: 8, width: 12, height: 12 }),
      cleft,
      cright,
      cfar,
      box('pleft', 'component', { x: 25, y: 8, width: 6, height: 6 }, {
        parent: 'observed:cleft',
      }),
      box('pmid', 'component', { x: 33, y: 8, width: 6, height: 6 }, {
        parent: 'observed:cleft',
      }),
      box('pright', 'component', { x: 52, y: 8, width: 6, height: 6 }, {
        parent: 'observed:cright',
      }),
      box('pfar', 'component', { x: 96, y: 8, width: 6, height: 6 }, {
        parent: 'observed:cfar',
      }),
    ],
  }
  return { ...world, sheet: sheetScene(world) }
}

/** The shared sheet of a world with its routes, as the web map draws it. */
export function sheetScene(world: AnnotatedArchitectureModel): SheetScene {
  return measuredSheetScene(world).scene
}

/** One group for every group id the boxes name, titled by that id. */
function groupsNamedBy(elements: readonly { group?: string }[]): AnnotatedGroup[] {
  return [...new Set(elements.flatMap(element => element.group ?? []))].map(id => ({ id, title: id, overview: '' }))
}

/** A world of hand-built boxes with no layout bounds of its own, for either viewer: its sheet has the web map's routes. */
export function worldOf(
  elements: WorldElement[],
  relationships: WorldRelationship[] = [],
  flows: ArchitectureFlow[] = [],
): ArchitectureWorld & TerminalViewModel & { sheet: SheetScene } {
  const world = {
    bounds: { x: 0, y: 0, width: 1, height: 1 },
    drafts: [],
    elements,
    groups: groupsNamedBy(elements),
    relationships,
    flows,
  }
  return { ...world, sheet: sheetScene(world) }
}

/** An observed relationship between two boxes, by id. */
export function uses(id: string, source: string, target: string): WorldRelationship {
  return {
    id,
    source: `observed:${source}`,
    target: `observed:${target}`,
    description: id,
    technology: '',
    origin: 'observed',
    route: [],
    label: null,
  }
}
