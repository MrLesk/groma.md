import type { Comparison } from '../../history/comparison.ts'
import type { GitRevision } from '../../history/revisions.ts'
import type { SheetScene } from '../../sheet/types.ts'
import type { ProjectProfile } from '../../project-profile.ts'
import type { ThemeDefinition } from '../../themes/definition.ts'
import type { AnnotatedArchitectureModel, WorkSnapshot } from '../../types.ts'
import type { WorkPin } from '../../work/pins.ts'
import type { SourcePayload } from '../source/read.ts'
import type { CodeFile } from '../source/structure.ts'

export const PUBLISHED_EVENT = 'groma:published'
export const PUBLISHED_VERSION_EVENT = 'groma:published-version'

export type WebRevision = GitRevision

export interface WebMapTimings {
  architectureLoadMilliseconds: number
  placementMilliseconds: number
  routingMilliseconds: number
  totalMilliseconds: number
}

/** Map state, changed by architecture folds or project-profile saves. */
export interface WebMapPayload {
  generation: number
  project: ProjectProfile | null
  revision: WebRevision | null
  comparison?: Comparison
  revisions: WebRevision[]
  world: AnnotatedArchitectureModel
  sheet: SheetScene
  timings: WebMapTimings
}

/** Optional work state, changed only by a work plugin publication. */
export interface WebWorkPayload {
  workGeneration: number
  /** The configured statuses and tasks the pins stand for. */
  work: WorkSnapshot
  pins: WorkPin[]
}

/** What the server ships on boot, on `/world.json` and on every SSE `world` event. */
export type WebPayload = WebMapPayload & WebWorkPayload

/** Repository-backed reads materialized before a static Web view is published. */
export interface PublishedReads {
  code: { element: string; files: readonly CodeFile[] }[]
  sources: { file: string; source: SourcePayload }[]
}

/** One ordinary or comparison view, already prepared by the same owners as live delivery. */
export interface PublishedView {
  payload: WebPayload
  reads: PublishedReads
}

export interface WorkspaceScopeItem {
  key: string
  title: string
  domainTitle?: string
  href: string
  active: boolean
  found: boolean
}

export type WebDelivery =
  /**
   * A read-only live map follows the files but offers no writes: groma web opens one when plugins are missing.
   * A project served from a workspace carries the address of the multi-project view, which its page links back to.
   */
  | {
    kind: 'live'
    readOnly?: boolean
    /**
     * True when the server runs this project's scanners and answers `plugin-settings`. A combined superproject map scans
     * nothing itself and a read-only map runs no scanner, so neither shows Plugins or a scanning warning.
     */
    hasPluginSettings?: boolean
    /** True for the map of several projects. A drawing becomes a page of one project, so it cannot be drawn on. */
    isCombined?: boolean
    workspaceUrl?: string
    workspaceLabel?: string
    workspaceProjects?: readonly WorkspaceScopeItem[]
  }
  | { kind: 'published'; views: PublishedView[] }

/** Initial page data, the one delivery boundary the browser must use, and the UI themes the project enables, in picker order. */
export type WebBootPayload = WebPayload & { delivery: WebDelivery; themes: ThemeDefinition[] }
