import {
  createCliRenderer,
} from '@opentui/core'
import type { CliRenderer } from '@opentui/core'
import { EMPTY_WORK_SNAPSHOT } from '@groma/work-source'
import type { WorkSource } from '@groma/work-source'

import { watchArchitecture } from './architecture-watch.ts'
import { loadAnnotatedArchitecture } from './core.ts'
import { loadEffectiveProjectProfile } from './project-profile.ts'
import { superprojectTreeIfConfigured } from './supergraph.ts'
import { listGromaRevisions, readGitRevision, withGitRevision } from './history/revisions.ts'
import { readTaskDiff } from './viewers/source/diff.ts'
import { readSource } from './viewers/source/read.ts'
import { readCodeStructure } from './viewers/source/structure.ts'
import { createScannerSession } from './scanner/session.ts'
import { mountPluginSettings } from './viewers/tui/plugin-settings.ts'
import { placeMap } from './sheet/drafts/lay.ts'
import { mountTerminalViewer } from './viewers/tui/terminal-viewer.ts'
import type { TerminalViewer } from './viewers/tui/terminal-viewer.ts'
import type { TerminalViewModel } from './viewers/tui/model.ts'
import { workSourceSession } from './work/sources.ts'

interface StartViewerOptions {
  scan?: boolean
  renderer?: CliRenderer
  workSource?: WorkSource
}

/** The architecture, its place on the shared sheet and the project profile, as the terminal viewer reads them. */
export async function loadTerminalModel(repositoryRoot: string): Promise<TerminalViewModel> {
  const model = await loadAnnotatedArchitecture(repositoryRoot)
  return { ...model, sheet: placeMap(model), project: await loadEffectiveProjectProfile(repositoryRoot) }
}

/** The architecture of one commit. It fails when the commit has none, or one that Groma no longer reads. */
async function loadRevision(repositoryRoot: string, revisionId: string): Promise<TerminalViewModel> {
  const model = await withGitRevision(repositoryRoot, revisionId, loadTerminalModel)
  if (model.project === undefined) throw new Error('No Groma architecture in this commit')
  return { ...model, revision: await readGitRevision(repositoryRoot, revisionId) }
}

export async function startTerminalViewer(
  repositoryRoot: string,
  options: StartViewerOptions = {},
): Promise<TerminalViewer> {
  const workSource = await workSourceSession(repositoryRoot, options.workSource)
  let work = EMPTY_WORK_SNAPSHOT
  let viewer: TerminalViewer
  let map: TerminalViewModel
  /** The commit on the map, or the one that is being read for it. */
  let wantedRevision: string | null = null
  let closed = false
  let publishChain = Promise.resolve()
  const publish = () => {
    const run = publishChain.then(async () => {
      if (closed || wantedRevision !== null || map.revision !== undefined) return
      const next = { ...await loadTerminalModel(repositoryRoot), pluginSettings: map.pluginSettings }
      if (closed || wantedRevision !== null || map.revision !== undefined) return
      map = next
      viewer.update({ ...map, work })
    }).catch(() => {})
    publishChain = run
    return run
  }
  const pullWork = () => {
    const run = workSource.read().then(snapshot => {
      if (closed) return
      work = snapshot
      if (map.revision === undefined && wantedRevision === null) viewer.update({ ...map, work })
    }).catch(() => {})
    return run
  }
  const readRevision = async (revisionId?: string): Promise<TerminalViewModel | undefined> => {
    const wanted = revisionId ?? null
    wantedRevision = wanted
    try {
      const next = await (revisionId === undefined ? loadTerminalModel(repositoryRoot) : loadRevision(repositoryRoot, revisionId))
      if (closed || wantedRevision !== wanted) return undefined
      map = { ...next, pluginSettings: map.pluginSettings }
      return { ...map, work: revisionId === undefined ? work : EMPTY_WORK_SNAPSHOT }
    } catch (error) {
      // The map stays at what it shows, so its live updates go on.
      if (wantedRevision === wanted) wantedRevision = map.revision?.id ?? null
      throw error
    }
  }
  const renderer = options.renderer ?? await createCliRenderer({
    clearOnShutdown: true,
    // A message printed over the map would tear it, such as that of a Backlog watch without a Backlog project.
    consoleMode: 'console-overlay',
    exitOnCtrlC: false,
    screenMode: 'alternate-screen',
    useMouse: true,
  })
  // The map stands on the terminal's own background, so ask for it while the project is read. The viewer takes the answer.
  void renderer.getPalette().catch(() => {})

  try {
    map = await loadTerminalModel(repositoryRoot)
    const superTree = await superprojectTreeIfConfigured(repositoryRoot)
    viewer = mountTerminalViewer(renderer, { ...map, work }, {
      onRefresh: publish,
      openPluginSettings: () => scannerSession === undefined ? Promise.resolve() : mountPluginSettings(renderer, scannerSession, repositoryRoot),
      readTask: id => workSource.readItem(id),
      readStructure: elementId => readCodeStructure(repositoryRoot, map, map.revision?.id ?? null, elementId),
      readSource: (elementId, file) => readSource(repositoryRoot, map, map.revision?.id ?? null, elementId, file),
      readTaskDiff: async taskId => {
        const item = work.items.find(candidate => candidate.id === taskId)
        if (!item?.modifiedFiles.length) return undefined
        // A checkout without the task's commit still has a readable task record.
        return readTaskDiff(repositoryRoot, item, work, superTree).catch(() => undefined)
      },
      listRevisions: () => listGromaRevisions(repositoryRoot),
      readRevision,
    })
    void pullWork()
    const scannerSession = superTree !== undefined ? undefined : await createScannerSession(repositoryRoot, {
      onPluginsChanged: () => workSource.reconfigure(),
      scan: options.scan, onFold: publish,
      onSettings: pluginSettings => { map = { ...map, pluginSettings }; viewer.update({ ...map, work: map.revision === undefined ? work : EMPTY_WORK_SNAPSHOT }) },
    })
    if (scannerSession !== undefined) {
      map = { ...map, pluginSettings: scannerSession.state }
      viewer.update({ ...map, work })
    }
    const watchTargets = [repositoryRoot, ...(superTree?.recordProjects.map(project => project.root) ?? [])]
    const architectureWatches = await Promise.all(watchTargets.map(targetRoot => watchArchitecture(targetRoot, {
      onChange: async () => { await workSource.reconfigure(); await scannerSession?.reconfigure(); await publish() },
    })))
    const workWatch = workSource.watch(() => {
      void pullWork()
    })
    const stopWatches = async () => {
      closed = true
      await Promise.all([
        workWatch.close(),
        scannerSession?.close(),
        ...architectureWatches.map(watch => watch.close()),
      ])
    }
    return {
      closed: viewer.closed.finally(stopWatches),
      destroy() {
        closed = true
        void stopWatches()
        viewer.destroy()
      },
      refresh: () => viewer.refresh(),
      update: next => viewer.update(next),
    }
  } catch (error) {
    renderer.destroy()
    await renderer.closed
    throw error
  }
}
