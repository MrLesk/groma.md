import { mkdir, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { EMPTY_WORK_SNAPSHOT } from '@groma/work-source'
import { watchArchitecture } from '../../architecture-watch.ts'
import { collectReferencedAssets, type ExportedAssetFile } from '../../assets.ts'
import { loadAnnotatedArchitecture } from '../../core.ts'
import { GromaFileSystem } from '../../groma-filesystem.ts'
import { compareArchitecture, ownedFiles, type SourceTexts } from '../../history/comparison.ts'
import type { GitRevision } from '../../history/revisions.ts'
import { readSourceTexts } from '../../history/snapshots.ts'
import {
  planExportRevisions,
  readSnapshotOutlines,
  type ExportRevisionPlan,
  type RevisionOptionInput,
} from '../../history/supergraph-history.ts'
import { measuredSheetScene } from '../../sheet/scene.ts'
import { superprojectTreeIfConfigured } from '../../supergraph.ts'
import { loadThemes } from '../../themes/configured.ts'
import type { ThemeDefinition } from '../../themes/definition.ts'
import type { TagFocus } from '../../tag-selection.ts'
import { knownTags } from '../../tags.ts'
import { renderPage } from './page.ts'
import { PUBLISHED_EVENT, PUBLISHED_VERSION_EVENT } from './payload.ts'
import type { PublishedView, WebBootPayload } from './payload.ts'
import { bundleRenderer, loadMapRoot } from './runtime.ts'
import { generateCover } from './sharing/images.ts'
import { coverFile } from './sharing/metadata.ts'

export interface WebExportHandle {
  readonly closed: Promise<void>
  close(): Promise<void>
}

/** The revisions, tag focus and publication settings for a static web map. */
export interface WebExportOptions {
  url?: string
  revision?: RevisionOptionInput
  from?: RevisionOptionInput
  /** Export only the subset these tags keep; absent exports everything. */
  filter?: TagFocus
  watch?: boolean
  onError?: (error: unknown) => void
}

function emptyWork(generation: number) {
  return { workGeneration: generation, work: EMPTY_WORK_SNAPSHOT, pins: [] }
}

async function snapshotView(
  repositoryRoot: string,
  root: string,
  revision: GitRevision | null,
  revisions: GitRevision[],
  generation: number,
  map: Awaited<ReturnType<typeof loadMapRoot>>,
  files: string[],
  sliceRevisions?: ReadonlyMap<string, string>,
): Promise<PublishedView> {
  if (map.project === null) throw new Error('No Groma architecture in this snapshot')
  const code = await readSnapshotOutlines(repositoryRoot, root, map.world, revision?.id ?? null, sliceRevisions)
  const texts = await readSourceTexts(root, files)
  const sources = Object.entries(texts).flatMap(([file, source]) => (
    source === undefined ? [] : [{ file, source: { source } }]
  ))
  return {
    payload: { generation, ...map, revision, revisions, ...emptyWork(generation) },
    reads: { code, sources },
  }
}

function sourceTexts(view: PublishedView): SourceTexts {
  return Object.fromEntries(view.reads.sources.map(item => [item.file, item.source.source]))
}

function comparisonView(before: PublishedView, after: PublishedView): PublishedView {
  const started = performance.now()
  const compared = compareArchitecture(before.payload.world, after.payload.world, sourceTexts(before), sourceTexts(after))
  const sheet = measuredSheetScene(compared.world)
  // Changed files use comparison hunks; ordinary source reads use B, or A for removed files.
  const sources = new Map([...before.reads.sources, ...after.reads.sources].map(item => [item.file, item]))
  return {
    payload: { ...after.payload, world: compared.world, sheet: sheet.scene,
      comparison: { from: before.payload.revision, components: compared.components, relationships: compared.relationships },
      timings: { architectureLoadMilliseconds: 0, ...sheet.timings, totalMilliseconds: performance.now() - started } },
    reads: { code: [], sources: [...sources.values()] },
  }
}

/**
 * Stops an export whose filter names a tag that nothing carries in the exported commits. Such a tag is most
 * likely mistyped, and a mistyped exclude would publish what it was meant to leave out.
 */
async function refuseTagsNothingCarries(roots: readonly string[], filter: TagFocus | undefined): Promise<void> {
  if (filter === undefined) return
  const worlds = await Promise.all(roots.map(root => loadAnnotatedArchitecture(root)))
  const carried = new Set(worlds.flatMap(world => knownTags(world)))
  const unused = [...filter.focused, ...filter.excluded].filter(tag => !carried.has(tag))
  if (unused.length > 0) throw new Error(`The export filter names ${unused.length === 1 ? 'a tag' : 'tags'} that nothing carries: ${unused.join(', ')}`)
}

function overviewTexts(payload: Pick<WebBootPayload, 'project' | 'world'>): (string | undefined)[] {
  return [
    payload.project?.overview,
    ...payload.world.elements.map(item => item.overview),
    ...payload.world.groups.map(item => item.overview),
    ...payload.world.flows.map(item => item.overview),
  ]
}

async function collectSnapshotAssets(
  snapshotRoot: string,
  texts: readonly (string | undefined)[],
): Promise<ExportedAssetFile[]> {
  const tree = await superprojectTreeIfConfigured(snapshotRoot)
  const roots = [snapshotRoot, ...(tree?.architectureProjects.map(project => project.root) ?? [])]
  const byName = new Map<string, ExportedAssetFile>()
  for (const candidateRoot of roots) {
    for (const asset of await collectReferencedAssets(candidateRoot, texts)) {
      if (!byName.has(asset.filename)) byName.set(asset.filename, asset)
    }
  }
  return [...byName.values()]
}

/** Materialize existing viewer reads while the requested roots are available; no Git reaches the browser. */
async function publishedSnapshot(
  root: string,
  plan: ExportRevisionPlan,
  generation: number,
  filter: TagFocus | undefined,
  themes: ThemeDefinition[],
): Promise<{ boot: WebBootPayload; assets: ExportedAssetFile[] }> {
  const { revisions, from, to } = plan
  return to.withSnapshot(async afterRoot => {
    if (from === undefined) await refuseTagsNothingCarries([afterRoot], filter)
    const afterMap = await loadMapRoot(afterRoot, undefined, filter)
    // A filter that leaves nothing of the exported commit is a mistake worth stopping for, not an empty site.
    if (filter !== undefined && afterMap.world.elements.length === 0) throw new Error('The export filter leaves no element to export')
    if (from === undefined) {
      const view = await snapshotView(root, afterRoot, to.revision, revisions, generation, afterMap, ownedFiles(afterMap.world), to.sliceRevisions)
      const assets = await collectSnapshotAssets(afterRoot, overviewTexts(view.payload))
      return { boot: { ...view.payload, delivery: { kind: 'published', views: [view] }, themes }, assets }
    }
    return from.withSnapshot(async beforeRoot => {
      // In a comparison a tag is carried when either commit carries it.
      await refuseTagsNothingCarries([afterRoot, beforeRoot], filter)
      const beforeMap = await loadMapRoot(beforeRoot, undefined, filter)
      const files = [...new Set([...ownedFiles(beforeMap.world), ...ownedFiles(afterMap.world)])]
      // A filtered snapshot reads only the files its own subset owns: a part excluded in one commit publishes no source from that commit.
      const filesOf = (map: typeof afterMap) => filter === undefined ? files : ownedFiles(map.world)
      // The time machine lists the commits newest first, as it does live.
      const history = [...revisions].reverse()
      const [before, after] = await Promise.all([
        snapshotView(root, beforeRoot, from.revision, history, generation, beforeMap, filesOf(beforeMap), from.sliceRevisions),
        snapshotView(root, afterRoot, to.revision, history, generation, afterMap, filesOf(afterMap), to.sliceRevisions),
      ])
      const [afterAssets, beforeAssets] = await Promise.all([
        collectSnapshotAssets(afterRoot, overviewTexts(after.payload)),
        collectSnapshotAssets(beforeRoot, overviewTexts(before.payload)),
      ])
      const assetMap = new Map(beforeAssets.map(item => [item.filename, item]))
      for (const item of afterAssets) assetMap.set(item.filename, item)
      // One comparison, from the starting commit to the destination; closing it opens either commit on its own.
      const comparison = comparisonView(before, after)
      return {
        boot: { ...comparison.payload, delivery: { kind: 'published', views: [before, after, comparison] }, themes },
        assets: [...assetMap.values()],
      }
    })
  })
}

async function replaceFile(filename: string, contents: string | Uint8Array): Promise<void> {
  const temporary = `${filename}.${process.pid}.tmp`
  await writeFile(temporary, contents)
  await rename(temporary, filename)
}

function snapshotScript(payload: WebBootPayload): string {
  return `globalThis.dispatchEvent(new CustomEvent(${JSON.stringify(PUBLISHED_EVENT)}, { detail: ${JSON.stringify(payload)} }));\n`
}

function versionScript(generation: number): string {
  return `globalThis.dispatchEvent(new CustomEvent(${JSON.stringify(PUBLISHED_VERSION_EVENT)}, { detail: ${generation} }));\n`
}

/** Writes the normal viewer as one static snapshot or two commits with comparison views. */
export async function exportWebViewer(
  repositoryRoot: string,
  outputDirectory: string,
  options: WebExportOptions = {},
): Promise<WebExportHandle> {
  const plan = await planExportRevisions(repositoryRoot, options)
  const { revisions } = plan
  const { filter } = options
  const url = options.url === undefined ? undefined : new URL(options.url)
  if (url !== undefined && !url.pathname.endsWith('/')) url.pathname += '/'
  const output = path.resolve(outputDirectory)
  const renderer = await bundleRenderer()

  let generation = Date.now()
  let closed = false
  let closePromise: () => void = () => {}
  const finished = new Promise<void>(resolve => { closePromise = resolve })

  async function publish(): Promise<void> {
    generation += 1
    const { boot: snapshot, assets } = await GromaFileSystem.open(repositoryRoot).withRead(async () => {
      // The working tree's config.json chooses the themes, also when the map comes from another commit.
      const themes = await loadThemes(repositoryRoot)
      return publishedSnapshot(repositoryRoot, plan, generation, filter, themes)
    })
    if (closed) return
    // Nothing is written before the snapshot exists, so an export that fails leaves no directory and no half-written site.
    await mkdir(output, { recursive: true })
    if (assets.length > 0) {
      await mkdir(path.join(output, 'assets'), { recursive: true })
      for (const asset of assets) {
        await replaceFile(path.join(output, 'assets', asset.filename), asset.bytes)
      }
    }
    await replaceFile(path.join(output, 'render.js'), renderer)
    for (const theme of snapshot.themes) {
      const cover = await generateCover(snapshot, theme)
      await replaceFile(path.join(output, coverFile(theme.id)), cover)
    }
    await replaceFile(path.join(output, 'snapshot.js'), snapshotScript(snapshot))
    await replaceFile(path.join(output, 'index.html'), renderPage(snapshot, url))
    await replaceFile(path.join(output, 'version.js'), versionScript(snapshot.generation))
  }

  await publish()
  let chain = Promise.resolve()
  function schedule(): void {
    chain = chain.then(publish).catch(error => { options.onError?.(error) })
  }
  const watch = options.watch && revisions.length === 0
    ? await watchArchitecture(repositoryRoot, { onChange: schedule }) : undefined
  return {
    closed: finished,
    async close() {
      if (closed) return
      closed = true
      await Promise.all([watch?.close(), chain])
      closePromise()
    },
  }
}
