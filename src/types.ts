import type { ScanDiagnostic, ScannerIdentity } from '@groma/scanner'
import type { WorkItem as SourceItem, WorkSnapshot as SourceSnapshot } from '@groma/work-source'
import type { ColorName } from './colors.ts'
import type { IconName } from './icons.ts'

export type C4Kind = 'actor' | 'system' | 'container' | 'component'
/** How the map presents a relationship: observed, or planned by a draft. */
export type RelationshipOrigin = 'observed' | 'draft'
/** How the map presents an element. Only a component can be virtual; `src/origin.ts` decides. */
export type Origin = RelationshipOrigin | 'virtual'
/** The OKF lifecycle word of an element. A document without one is stable. */
export type ElementStatus = 'draft' | 'stable'
export type TerminalLevel = 'context' | 'components'

export interface Point {
  x: number
  y: number
}

export interface Bounds extends Point {
  width: number
  height: number
}

export interface CodeReference {
  scanner: string
  file: string
  symbol?: string
  /** Runtime layout measurement; never stored in architecture Markdown. */
  dependencies?: number
  /** Runtime layout measurement; never stored in architecture Markdown. */
  dependents?: number
  /** Runtime source measurement; authored architecture never supplies it. */
  lines?: number
}

export type MarkdownNode = string | MarkdownElement
export type MarkdownElement = [
  string,
  Record<string, unknown>,
  ...MarkdownNode[],
]

export interface ArchitectureFrontmatter extends Record<string, unknown> {
  type?: unknown
  title?: unknown
  description?: unknown
  tags?: unknown
  groma?: unknown
}

export interface ArchitectureDocument {
  sourceFilename: string
  /** Complete Markdown for a record converted in memory during a load. */
  markdown?: string
  body: string
  nodes: MarkdownNode[]
  frontmatter: ArchitectureFrontmatter
}

/** Every Markdown record under the Groma directory, read in one pass. */
export interface ArchitectureRecords {
  flows: ArchitectureDocument[]
  /** Group records under groups/. */
  groups: ArchitectureDocument[]
  /** C4 element documents, including their outgoing relationships. */
  documents: ArchitectureDocument[]
  /** Draft records under drafts/. */
  drafts: ArchitectureDocument[]
}

export interface FilesystemAccess {
  operation: 'read-directory' | 'read-file' | 'write-file' | 'remove'
  filename: string
}

export type FilesystemAccessHandler = (access: FilesystemAccess) => void

export interface ScanSummary {
  scannerFailures?: { scanner: string; message: string }[]
  created: number
  refreshed: number
  matched: number
  /** Messages from successful scanners, with their origin; omitted when there are none. */
  scannerDiagnostics?: { scanner: ScannerIdentity; diagnostic: ScanDiagnostic }[]
  /** Architecture findings from the current scan; omitted when there are none. */
  findings?: number
  /** Successful observations disagree; disputed claims do not establish derived relationships. */
  evidenceConflicts?: ScanDiagnostic[]
}

export type {
  WorkChecklistItem,
  WorkComment,
  WorkItemDetails,
} from '@groma/work-source'

export interface WorkItem extends SourceItem {
  /** Confirmed current paths for map lookup. The task and its diff keep the recorded paths. */
  renamedFiles?: Record<string, string>
}

export interface WorkSnapshot extends SourceSnapshot {
  items: WorkItem[]
}

export interface LinkedGromaProject {
  path: string
  title: string
  href: string
}

export interface ArchitectureElement {
  id: string
  kind: C4Kind
  title: string
  description?: string
  overview: string
  parentId: string | null
  external: boolean
  /** Relative path to another Groma project folder (optionally `#<system-id>`), only on external systems. */
  project?: string
  technology?: string
  /** OKF tags: authored categories that cut across the hierarchy. Omitted when the element has none. */
  tags?: string[]
  /** The authored color name; each UI theme decides what it looks like. */
  color?: ColorName
  /** The authored icon name; each viewer decides how to draw it. */
  icon?: IconName
  code: CodeReference[]
  status: ElementStatus
  /** The draft record this element belongs to; a stable element may carry it too. */
  draft?: string
  sourceFilename: string
}

/** One interaction addressed by exact source files or declared element IDs. */
export interface RelationshipConnection {
  source: string
  target: string
  description: string
  technology: string
  status: ElementStatus
  authored: boolean
}

export interface ArchitectureRelationship {
  /** File and concept connections represented by this map relationship. */
  connections: RelationshipConnection[]
  status: ElementStatus
  sourceId: string
  targetId: string
  description: string
  technology: string
  sourceFilename: string
  targetSourceFilename: string
}

export interface ArchitectureModel {
  elements: ArchitectureElement[]
  relationships: ArchitectureRelationship[]
}

export interface AnnotatedElement {
  representationId: string
  id: string
  kind: C4Kind
  title: string
  description?: string
  overview: string
  parent: string | null
  children: string[]
  external: boolean
  /** Relative path to another Groma project folder, authored on an external system. */
  project?: string
  /** Resolved Groma project on disk for an external system not stitched into the current view. */
  linkedProject?: LinkedGromaProject
  /** Mounted project key in a composed supergraph. */
  projectKey?: string
  /** Mounted project display title in a composed supergraph. */
  projectTitle?: string
  /** Enclosing superproject title when nested inside a multi-level supergraph. */
  domainTitle?: string
  /** The id of the group whose record lists this component. */
  group?: string
  technology?: string
  /** OKF tags: authored categories that cut across the hierarchy. Omitted when the element has none. */
  tags?: string[]
  /** The authored color name; each UI theme decides what it looks like. */
  color?: ColorName
  /** The authored icon name; each viewer decides how to draw it. */
  icon?: IconName
  code: CodeReference[]
  /** Total lines across the code files; absent only in hand-built worlds. */
  codeLines?: number
  /** Core decision that this element may move; absent only in hand-built worlds. */
  movable?: boolean
  origin: Origin
  draft?: string
}

export interface AnnotatedRelationship {
  connections?: RelationshipConnection[]
  id: string
  source: string
  target: string
  description: string
  technology: string
  origin: RelationshipOrigin
  draft?: string
}

/** An authored row whose file endpoints need review in the current checkout. */
export interface StaleRelationship extends RelationshipConnection {
  document: string
  sourceIssue?: 'missing' | 'unowned'
  targetIssue?: 'missing' | 'unowned'
  projectKey?: string
  projectTitle?: string
}

export interface UnresolvedFlowStep {
  flow: string
  source: string
  target: string
}

/** Semantic architecture needed by a view before any renderer adds geometry. */
export interface ArchitectureGraph {
  flows: ArchitectureFlow[]
  groups: AnnotatedGroup[]
  elements: AnnotatedElement[]
  relationships: AnnotatedRelationship[]
  /** Review questions from the current scan; omitted when the process has not scanned. */
  findings?: readonly ArchitectureFinding[]
  /** Only a live map compares saved links with checked-out files. */
  staleRelationships?: readonly StaleRelationship[]
  unresolvedFlowSteps?: readonly UnresolvedFlowStep[]
}

export interface ArchitectureFindingInstance {
  file: string
  startLine: number
  endLine: number
  name: string
  owner?: string
}

/** A possible duplicated or similar implementation. Not a collaboration and not a required change. */
export interface ArchitectureFinding {
  id: string
  kind: 'duplicated-logic'
  title: string
  match: 'exact' | 'similar'
  instances: ArchitectureFindingInstance[]
  differences: string[]
}

/** A named scenario; steps reference existing relationships in their authored order. */
export interface ArchitectureFlow {
  id: string
  title: string
  description?: string
  tags?: string[]
  overview: string
  sourceFilename: string
  steps: FlowStep[]
}

/**
 * A named set of components of one container, read from its own document. It is an overlay on the
 * hierarchy: never a parent, never a relationship end.
 */
export interface ArchitectureGroup {
  id: string
  title: string
  description?: string
  tags?: string[]
  /** The color of the group's zone and the icon before its name. Members keep their own appearance. */
  color?: ColorName
  icon?: IconName
  overview: string
  /** The components the document links under "## Members", in its order. */
  memberIds: string[]
  sourceFilename: string
}

/**
 * A group as a view sees it. A view finds the members the other way round: each one names its
 * group in AnnotatedElement.group, as it names its parent. Every other field of the stored group
 * reaches the views and the exports, so a field added to ArchitectureGroup is published too.
 */
export type AnnotatedGroup = Omit<ArchitectureGroup, 'memberIds' | 'sourceFilename'>

export interface FlowStep {
  relationshipId: string
  source: string
  target: string
  action: string
}

export interface AnnotatedArchitectureModel extends ArchitectureGraph {
  drafts: string[]
}

export interface WorldElement extends AnnotatedElement {
  bounds: Bounds
}

export interface WorldRelationship extends AnnotatedRelationship {
  route: Point[]
  label: Bounds | null
}

export interface ArchitectureWorld {
  flows: ArchitectureFlow[]
  bounds: Bounds
  elements: WorldElement[]
  groups: AnnotatedGroup[]
  relationships: WorldRelationship[]
}
