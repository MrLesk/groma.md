import type { ScanDiagnostic, ScannerIdentity } from '@groma/scanner'
import type { WorkItem as SourceItem, WorkSnapshot as SourceSnapshot } from '@groma/work-source'
import type { ColorName } from './colors.ts'
import type { IconName } from './icons.ts'

export type C4Kind = 'actor' | 'system' | 'container' | 'component'
/** How the map presents a relationship: observed, or planned by a draft. */
export type RelationshipOrigin = 'observed' | 'draft'
/** How the map presents an element. Only a component can be virtual; `src/origin.ts` decides. */
export type Origin = RelationshipOrigin | 'virtual'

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

/** A stored draft page. src/drafts/page.ts reads it, so a page with a mistake never stops the other records from loading. */
export interface DraftRecord {
  sourceFilename: string
  markdown: string
}

/** Every Markdown record under the Groma directory, read in one pass. */
export interface ArchitectureRecords {
  flows: ArchitectureDocument[]
  /** Group records under groups/. */
  groups: ArchitectureDocument[]
  /** C4 element documents, including their outgoing relationships. */
  documents: ArchitectureDocument[]
  /** Draft pages under drafts/. */
  drafts: DraftRecord[]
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
  sourceFilename: string
}

/** The document that stores a relationship row: a project's own documents, or a superproject's relationships.md. */
export type RelationshipOwner = { project: string } | { superproject: string }

/** One interaction addressed by exact source files or declared element IDs. */
export interface RelationshipConnection {
  source: string
  target: string
  description: string
  technology: string
  authored: boolean
  /** On a combined map, the copy's document: an edit or removal writes that document. */
  storedIn?: RelationshipOwner
}

export interface ArchitectureRelationship {
  /** File and concept connections represented by this map relationship. */
  connections: RelationshipConnection[]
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
  /** The draft that plans this part, and whether it is approved. Only a part with origin `draft` has them. */
  draft?: string
  approved?: boolean
}

export interface AnnotatedRelationship {
  connections?: RelationshipConnection[]
  id: string
  source: string
  target: string
  description: string
  technology: string
  origin: RelationshipOrigin
  /** The draft that plans this relationship. Only one with origin `draft` has it. */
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
  /** The draft that plans this flow. */
  draft?: string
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
export type AnnotatedGroup = Omit<ArchitectureGroup, 'memberIds' | 'sourceFilename'> & {
  /** The draft that plans this group, and whether it is approved. */
  draft?: string
  approved?: boolean
}

export interface FlowStep {
  relationshipId: string
  source: string
  target: string
  action: string
}

/** What a draft can plan or change: a C4 element, or a group, which is none. */
export type PartKind = C4Kind | 'group'

/** What a draft says about something new. It has no record of its own until it is built. */
interface Planned {
  state: 'planned'
  id: string
  external: boolean
  title: string
  /** What the part does, in one sentence. */
  description?: string
  /** The longer text below the part's line. */
  overview: string
  technology?: string
  color?: ColorName
  icon?: IconName
  tags?: string[]
  /** The planned part or the existing element it stands on; null at the top level. */
  parentId: string | null
  /** The planned or existing group a component is in. */
  group?: string
}

export interface PlannedElement extends Planned {
  kind: C4Kind
}

export interface PlannedGroup extends Planned {
  kind: 'group'
}

export type PlannedPart = PlannedElement | PlannedGroup

/**
 * An element or a group that exists and that a draft names: `current` as a surface for new parts or to
 * change it, `built` when the draft asked for it, `leaving` when the draft removes it.
 */
export interface ExistingPart {
  state: 'current' | 'built' | 'leaving'
  id: string
  /** What the draft changes about it, or why it goes away, in the author's words. */
  change?: string
}

/** A part that the draft removed. Only its title is left. */
export interface GonePart {
  state: 'gone'
  title: string
}

/** One line under "## Parts" of a draft page. */
export type DraftPart = PlannedPart | ExistingPart | GonePart

export interface DraftConnection {
  source: string
  target: string
  description: string
  technology: string
}

export interface DraftFlow {
  title: string
  overview: string
  steps: { source: string; target: string; action: string }[]
}

/**
 * One draft page as data: what should exist, connect, change and go. src/drafts/ reads and writes it.
 * src/drafts/graph.ts also puts its planned parts, connections and flows on the map, with origin `draft`.
 */
export interface ArchitectureDraft {
  /** The name of the page's file. */
  id: string
  title: string
  /** What the draft is for: the text of the page outside its lists. */
  outcome: string
  /** A person said: build exactly this. The page stores it as the standard OKF status. */
  approved: boolean
  parts: DraftPart[]
  connections: DraftConnection[]
  flows: DraftFlow[]
  /**
   * Where a person put a new part, by its id: whole cells from the corner of what it stands on. The islands that all
   * people and all external systems share have one under their keys, see src/shared-islands.ts.
   */
  places: Record<string, [gx: number, gy: number]>
  /** Frontmatter that Groma keeps and does not interpret. */
  otherFields: Record<string, unknown>
  sourceFilename: string
  /** The mounted project that stores the page, on a combined map. Its new parts belong to that project too. */
  project?: Pick<AnnotatedElement, 'projectKey' | 'projectTitle' | 'domainTitle'>
  /**
   * What a person approves, as text. A loaded draft carries it, so that the map can send back the plan the person read
   * and a plan that changed since is not approved. A draft with a problem has none, because it cannot be approved.
   */
  plan?: string
  /** Why the page does not fit the architecture. The draft then plans nothing until its page is corrected. */
  problem?: string
}

export interface AnnotatedArchitectureModel extends ArchitectureGraph {
  drafts: ArchitectureDraft[]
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
