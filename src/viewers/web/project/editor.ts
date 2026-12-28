import type { ProjectProfile } from '../../../project-profile.ts'
import { changedEdit, type EditValues } from '../../../authoring-conflict.ts'
import { approvalBar } from '../atoms/write-form.ts'
import type { WebDataSource } from '../data.ts'
import type { IsoMap } from '../iso/painting/map.ts'
import { readSavedEditorMode } from '../markdown/context.ts'
import { createMarkdownEditorField } from '../markdown/editor.ts'

export const projectEditorCss = `
  #project-editor {
    position: fixed;
    max-height: calc(100dvh - 32px);
    margin: 0;
    padding: 0;
    overflow: visible;
    color: var(--ink);
    background: color-mix(in srgb, var(--paper) 78%, transparent);
    border: 1px solid color-mix(in srgb, var(--ink) 16%, transparent);
    border-radius: var(--chrome-radius);
    box-shadow: 0 16px 48px color-mix(in srgb, var(--ink) 18%, transparent);
    backdrop-filter: blur(18px);
  }
  #project-editor::backdrop { background: color-mix(in srgb, var(--ink) 8%, transparent); }
  #project-editor form {
    position: relative; z-index: 1; display: grid; gap: 12px; max-height: calc(100dvh - 32px); padding: 20px;
    overflow-y: auto; border-radius: inherit; background: inherit;
  }
  #project-editor .anchor-line {
    position: absolute; z-index: 0; height: 1px; background: var(--map-line);
    transform-origin: left center; pointer-events: none;
  }
  #project-editor h1 { margin: 0; font-size: 18px; line-height: 1.3; }
  @media (max-width: 640px) {
    #project-editor { width: calc(100vw - 24px); max-height: calc(100dvh - 24px); }
    #project-editor form { gap: 10px; max-height: calc(100dvh - 24px); padding: 16px; }
  }
`

const VIEWPORT_INSET = 16
const EDITOR_GAP = 24

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), Math.max(minimum, maximum))
}

function placeEditor(dialog: HTMLDialogElement, anchor: Element, line: HTMLElement): void {
  const anchorRect = anchor.getBoundingClientRect()
  const editorRect = dialog.getBoundingClientRect()
  const left = clamp(
    anchorRect.right + EDITOR_GAP,
    VIEWPORT_INSET,
    innerWidth - editorRect.width - VIEWPORT_INSET,
  )
  const top = clamp(
    anchorRect.top - editorRect.height - EDITOR_GAP,
    VIEWPORT_INSET,
    innerHeight - editorRect.height - VIEWPORT_INSET,
  )
  dialog.style.left = `${left}px`
  dialog.style.top = `${top}px`

  const placed = dialog.getBoundingClientRect()
  const anchorX = anchorRect.left + anchorRect.width / 2
  const anchorY = anchorRect.top + anchorRect.height / 2
  const lineX = clamp(anchorX, placed.left, placed.right)
  const lineY = clamp(anchorY, placed.top, placed.bottom)
  const dx = anchorX - lineX
  const dy = anchorY - lineY
  line.style.left = `${lineX - placed.left}px`
  line.style.top = `${lineY - placed.top}px`
  line.style.width = `${Math.hypot(dx, dy)}px`
  line.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`
}

function createProjectEditor(
  save: (input: EditValues & { original: EditValues }) => Promise<void>,
) {
  const dialog = document.createElement('dialog')
  dialog.id = 'project-editor'
  dialog.innerHTML = '<span class="anchor-line" aria-hidden="true"></span><form class="write-form"><h1></h1><label>Title<input name="title" required></label><label>Description<input name="description"></label></form>'
  document.body.append(dialog)

  const line = dialog.querySelector<HTMLElement>('.anchor-line')!
  const form = dialog.querySelector('form')!
  const heading = form.querySelector('h1')!
  const title = form.elements.namedItem('title') as HTMLInputElement
  const description = form.elements.namedItem('description') as HTMLInputElement
  let anchor: Element | undefined
  let original: EditValues = {}

  const overviewEditor = createMarkdownEditorField({
    name: 'overview',
    label: 'Overview',
    required: true,
    allowH2: true,
    onModeChange() {
      if (dialog.open && anchor !== undefined) placeEditor(dialog, anchor, line)
    },
  })
  form.append(overviewEditor.element)

  const approval = approvalBar('Save')
  form.append(approval.bar)

  window.addEventListener('resize', () => {
    if (dialog.open && anchor !== undefined) placeEditor(dialog, anchor, line)
  })

  approval.cancel.addEventListener('click', () => dialog.close())
  form.addEventListener('submit', async event => {
    event.preventDefault()
    const input = changedEdit(original, {
      title: title.value,
      overview: overviewEditor.getValue(),
      description: description.value,
    })
    // Save without a change closes the dialog and writes nothing.
    const outcome = await approval.approve(async () => {
      if (Object.keys(input.original).length) await save(input)
    })
    if (outcome === 'stored') dialog.close()
  })

  return {
    open(profile: ProjectProfile) {
      anchor = document.querySelector('[data-project-edit]')!
      heading.textContent = `Edit ${profile.title}`
      title.value = profile.title
      description.value = profile.description ?? ''
      overviewEditor.setMode(readSavedEditorMode())
      overviewEditor.setValue(profile.overview)
      original = { title: title.value, description: description.value, overview: overviewEditor.getValue() }
      approval.clear()
      dialog.showModal()
      placeEditor(dialog, anchor, line)
      title.focus()
    },
  }
}

/**
 * Opens the editor from the pencil on the project plate. Answers with the way a click opens it; the keyboard is bound
 * here. `profile` is undefined while the project cannot be edited.
 */
export function bindProjectPencil(map: IsoMap, edit: WebDataSource['edit'], profile: () => ProjectProfile | undefined): () => void {
  if (edit === undefined) return () => {}
  const editor = createProjectEditor(input => edit({ id: 'project', ...input }))
  const open = (): void => {
    const current = profile()
    if (current !== undefined) editor.open(current)
  }
  map.svg.addEventListener('keydown', event => {
    if (!map.isProjectEdit(event.target) || (event.key !== 'Enter' && event.key !== ' ')) return
    event.preventDefault()
    open()
  })
  return open
}
