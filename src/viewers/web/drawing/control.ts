import { connectionBetween, isBetween, plannedPart, withConnection, withFacts, withoutConnection, withoutPart, type Ends } from '../../../drafts/edit.ts'
import type { StoreDrawingInput } from '../../../drafts/store.ts'
import { EXTERNAL_ISLAND } from '../../../shared-islands.ts'
import { givesId } from '../../../naming.ts'
import type { AnnotatedArchitectureModel, AnnotatedRelationship, ArchitectureDraft, Point } from '../../../types.ts'
import { isTextField } from '../chrome/shortcuts.ts'
import type { DraftReading } from '../draft/pane.ts'
import { fromPane, toPane } from '../iso/camera/camera.ts'
import type { MapTool } from '../iso/camera/pointer.ts'
import type { createCameraSession } from '../iso/camera/session.ts'
import { boundsOf, boxFaces, project } from '../iso/projection/project.ts'
import { withPieces } from '../iso/view-motion/morph.ts'
import type { MapAnimator, MapMotion } from '../iso/view-motion/presentation.ts'
import type { WebPayload } from '../payload.ts'
import { draftWithId, noSelection, retainLiveSelection, selectedArchitecture, selectOne, type Selection } from '../selection.ts'
import { createDrawBar, drawBarCss } from './bar.ts'
import { createGestures, gesturesCss, type Canvas } from './gestures.ts'
import type { Hand, Landing } from './hand.ts'
import { keyAction, type KeyAction } from './keys.ts'
import { createNameTag, nameTagCss, NAMING_ROOM } from './name-tag.ts'
import { createDrawingPane, drawingPaneCss } from './pane.ts'
import { difference, rectOf } from './pieces.ts'
import { createDrawingSession, type DrawingSession, type Step } from './session.ts'
import type { Tool } from './tools.ts'

/** What drawing needs of the page. */
export interface DrawingPage extends Canvas {
  /** The map pane. */
  host: HTMLElement
  detailsHost: HTMLElement
  camera: ReturnType<typeof createCameraSession>
  motion: MapMotion
  animator: MapAnimator
  selection(): Selection
  /** The map as the server stored it last, which the page shows while nobody draws. */
  stored(): WebPayload
  show(payload: WebPayload, selection: Selection): void
  /** The drawing begins or ends. */
  onToggle(): void
  /** On a phone the pane covers the map, so it opens only when a person asks for it. */
  isPhone(): boolean
  /** Stores a drawing and answers with the id of its draft, once `stored` has it. */
  store(input: StoreDrawingInput): Promise<string>
}

export type Drawing = ReturnType<typeof createDrawing>

/** What waits while a person draws: other revisions, other drafts, views that hide parts, and writes that would change the map. */
const WAITING = '#revision, #draft-control, #tag-control, #add, #map-view [data-view="layers"]'

/**
 * Drawing on the map: a person puts parts down, connects and names them, and Save makes one draft of it. The map shows
 * every step at once, and until Save nothing is stored.
 */
export function createDrawing(page: DrawingPage) {
  let open: { session: DrawingSession; gestures: ReturnType<typeof createGestures> } | undefined
  /** The button that began the drawing, when the keyboard was on it. */
  let opener: HTMLElement | null = null
  const nameTag = createNameTag(page.host)
  const pane = createDrawingPane(page.detailsHost, { take, rename, preview })
  const bar = createDrawBar(page.host.parentElement!, {
    choose,
    undo: () => goTo(session => session.undo()),
    redo: () => goTo(session => session.redo()),
    previewTitle: title => preview(title !== open!.session.now.draft.title),
    rename: title => {
      if (title !== open!.session.now.draft.title) take(draft => ({ ...draft, title }))
    },
    cancel,
    save,
    onSaving: pane.wait,
  })

  function choose(tool: Tool): void {
    bar.chosen()
    open?.gestures.choose(tool)
  }

  function setOpen(next: typeof open): void {
    open = next
    document.body.toggleAttribute('data-drawing', next !== undefined)
    for (const element of document.querySelectorAll<HTMLElement>(WAITING)) element.inert = next !== undefined
    // In Layers a surface is not drawn where its ground is.
    if (page.motion.view === 'layers') page.animator.choose('iso')
    // The camera stays where the person has it, also after the drawing. Only the welcome card has a place of its own.
    page.camera.touched = !isBlank()
    page.camera.hold()
    page.onToggle()
  }

  /** A project without a map yet. Its welcome card stands over the empty sheet, except while a person draws. */
  const isBlank = (): boolean => page.stored().world.elements.length === 0

  function start(opened?: ArchitectureDraft): void {
    if (open !== undefined) return
    opener = document.querySelector(':focus-visible')
    const session = createDrawingSession(page.stored(), opened)
    setOpen({ session, gestures: createGestures(session, page, { onTool: () => paintBar(), onPutDown: putDown, onConnect: connect }) })
    bar.show(opener !== null)
    show(noSelection)
    if (isBlank()) page.camera.centre()
  }

  /** Ends the drawing and opens a draft that is stored, if there is one. */
  function stop(draftId: string | undefined): void {
    open?.gestures.choose('select')
    nameTag.close()
    bar.hide()
    setOpen(undefined)
    page.show(page.stored(), draftId === undefined ? noSelection : { kind: 'draft', id: draftId })
  }

  function cancel(): void {
    stop(open?.session.opened?.id)
    opener?.focus()
  }

  async function save(): Promise<void> {
    const { now, opened } = open!.session
    const id = await page.store({ draft: now.draft, ...(opened === undefined ? {} : { opened }) })
    // The stored map looks exactly like the drawing, but its new parts have other ids. Nothing on it moves.
    page.motion.jump(page.stored().sheet)
    stop(id)
  }

  function preview(changed: boolean): void {
    if (!open) return
    pane.preview(open.session, changed)
    paintBar(changed)
  }

  function paintBar(editing = false): void {
    const { session, gestures } = open!
    const { draft } = session.now
    // A new draft asks for something. One that was opened can also lose its last part.
    const canBeStored = session.opened !== undefined || draft.parts.length + draft.connections.length > 0
    bar.paint({
      tool: gestures.tool, title: draft.title, canUndo: session.canUndo, canRedo: session.canRedo,
      canSave: (session.canUndo || editing) && canBeStored,
      needsReapproval: session.opened?.approved === true && (editing || !draft.approved),
    })
  }

  /** What is selected while nothing on the map is: the draft itself, once there is something of it. */
  function resting(): Selection {
    const { draft, world } = open!.session.now
    return page.isPhone() || draftWithId(draft.id, world) === undefined ? noSelection : { kind: 'draft', id: draft.id }
  }

  /** Shows the drawing as it is now. */
  function show(selection: Selection): void {
    const { world, sheet } = open!.session.now
    const stored = page.stored()
    const kept = retainLiveSelection(selection, world, sheet.zones, stored.work.items)
    page.show({ ...stored, world, sheet }, kept.kind === 'none' ? resting() : kept)
    paintBar()
  }

  /** The selection on another version of the map. The id of a connection is its position, so its ends find it again. */
  function followed(before: AnnotatedArchitectureModel): Selection {
    const selection = page.selection()
    const { relationships } = open!.session.now.world
    if (selection.kind !== 'architecture') return selection
    const ids = selection.ids.flatMap(id => {
      const connection = before.relationships.find(relationship => relationship.id === id)
      return connection === undefined ? [id] : relationships.filter(isBetween(connection)).map(({ id: next }) => next)
    })
    return { kind: 'architecture', ids }
  }

  /** Moves to another version of the drawing. */
  function goTo(move: (session: DrawingSession) => void): void {
    if (open === undefined) return
    nameTag.close()
    const before = open.session.now.world
    move(open.session)
    // What hangs at the pointer was taken from the version before.
    open.gestures.choose(open.gestures.tool)
    show(followed(before))
  }

  function take(step: Step): void {
    goTo(session => session.take(step))
  }

  function rename(id: string, title: string): void {
    if (givesId(title)) take(draft => withFacts(draft, id, { title }))
  }

  /** Asks for a few words about a thing on the map, beside it. The thing may still move until it is at `settled`. */
  function ask(placeholder: string, pointOnMap: () => Point | undefined, settled: Point, answer: (text: string) => void, room = NAMING_ROOM): void {
    const inPane = (): Point | undefined => {
      const point = pointOnMap()
      return point && toPane(point, page.camera.current)
    }
    nameTag.ask({ placeholder, at: inPane, answer })
    page.camera.reveal(settled, room)
  }

  /** Where the anchor of a part will be once the map has settled. */
  function settledAnchor(id: string): Point {
    const anchor = page.map.anchorOf(id)!
    const way = difference(rectOf(open!.session.now.sheet, id), rectOf(page.motion.sheet, id))
    const { x, y } = project(way.gx, way.gy, 0, page.motion.pose)
    return { x: anchor.x + x, y: anchor.y + y }
  }

  /** An external system lands on a shared island that can be much wider than its name field. */
  function externalRoom(anchor: Point) {
    const rect = rectOf(open!.session.now.sheet, EXTERNAL_ISLAND)
    const bounds = boundsOf(boxFaces(rect, 0, 0, page.motion.pose).flatMap(face => face.points))
    const { k } = page.camera.target
    return {
      ...NAMING_ROOM,
      left: Math.max(NAMING_ROOM.left, (anchor.x - bounds.x) * k),
      right: Math.max(NAMING_ROOM.right, (bounds.x + bounds.width - anchor.x) * k),
    }
  }

  function putDown({ part, isNew }: Hand, { step, arrival, pieces, missing }: Landing): void {
    open!.session.take(step, arrival, missing)
    // The part moves on from where the person let go of it.
    page.motion.jump(withPieces(page.motion.sheet, pieces))
    show(page.isPhone() ? noSelection : selectOne(part.id))
    if (!isNew) return
    const anchor = settledAnchor(part.id)
    const room = part.external ? externalRoom(anchor) : NAMING_ROOM
    ask(part.title, () => page.map.anchorOf(part.id), anchor, title => rename(part.id, title), room)
  }

  function connectionOnMap(ends: Ends): AnnotatedRelationship | undefined {
    return open!.session.now.world.relationships.find(isBetween(ends))
  }

  function connect(ends: Ends, at: Point): void {
    const known = connectionOnMap(ends)
    if (known === undefined) open!.session.take(draft => withConnection(draft, ends, { description: 'Uses' }))
    show(page.isPhone() ? noSelection : selectOne(connectionOnMap(ends)!.id))
    if (known !== undefined) return
    const point = fromPane(at, page.camera.current)
    ask('What happens here?', () => point, point, description => take(draft => withConnection(draft, ends, { description })))
  }

  /** Takes away what is selected, as far as this draft plans it. */
  function removeSelected(): void {
    const { draft, world } = open!.session.now
    const ids = selectedArchitecture(page.selection())
    const parts = ids.filter(id => plannedPart(draft, id) !== undefined)
    const connections = world.relationships.filter(ends => ids.includes(ends.id) && connectionBetween(draft, ends) !== undefined)
    if (parts.length + connections.length === 0) return
    take(before => connections.reduce(withoutConnection, parts.reduce(withoutPart, before)))
  }

  /** Lets go step by step. Answers false when there is nothing left to let go of. */
  function letGo(target: EventTarget | null): boolean {
    const { gestures } = open!
    if (nameTag.isOpen) nameTag.close()
    else if (gestures.isBusy && !isTextField(target)) gestures.choose('select')
    else return false
    return true
  }

  /** Does what a key asks for. Answers false for an Escape that is left for the page. */
  function obey(action: KeyAction, target: EventTarget | null): boolean {
    if (action === 'escape') return letGo(target)
    if (action === 'undo') goTo(session => session.undo())
    else if (action === 'redo') goTo(session => session.redo())
    else if (action === 'remove') removeSelected()
    else choose(action)
    return true
  }

  // Caught before the page gets it: there Escape would also close the pane. An open dialog keeps its keys.
  document.addEventListener('keydown', event => {
    if (open === undefined || bar.isSaving || document.querySelector('dialog:modal') !== null) return
    const action = keyAction(event)
    if (action === undefined || !obey(action, event.target)) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }, true)
  window.addEventListener('beforeunload', event => { if (open?.session.canUndo) event.preventDefault() })

  return {
    get defaultNames(): ReadonlySet<string> | undefined { return open?.session.defaultNames },
    get isOpen(): boolean { return open !== undefined },
    start,
    /** The tools take the pointer before the map does. */
    get mapTool(): MapTool | undefined { return bar.isSaving ? undefined : open?.gestures.mapTool },
    /** Keeps what hangs at the pointer, and the field on the map, in place while the camera moves. */
    follow(): void {
      open?.gestures.follow()
      nameTag.follow()
    },
    /** What a click beside everything selects. Undefined while nobody draws. */
    get resting(): Selection | undefined { return open === undefined ? undefined : resting() },
    /** Paints the pane of what this draft plans. Answers false for everything else, which is only read. */
    paintPane: (selection: Selection, reading: DraftReading): boolean => open !== undefined && pane.paint(selection, open.session, reading),
    /** What the address names meanwhile: the stored draft that was opened. The ids of a drawing are gone after Save. */
    get linked(): Selection | undefined {
      if (open === undefined) return undefined
      const { opened } = open.session
      return opened === undefined ? noSelection : { kind: 'draft', id: opened.id }
    },
  }
}

export const drawingCss = `
  body[data-drawing] :is(#pins, #work, #c4-filter, #empty) { display: none; }
  :is(${WAITING}) { transition: opacity var(--chrome-motion) var(--chrome-ease); }
  body[data-drawing] :is(${WAITING}) { opacity: .35; }
  ${drawBarCss}${gesturesCss}${nameTagCss}${drawingPaneCss}
`
