import { approvalBar } from '../atoms/write-form.ts'
import type { WebDataSource } from '../data.ts'
import { readSavedEditorMode } from '../markdown/context.ts'
import { createMarkdownEditorField } from '../markdown/editor.ts'
import type { CreationKind } from './intent.ts'

type Creation = { kind: CreationKind; parent?: string; parentTitle?: string } | { kind: 'group'; members: string[] }

/** Creation collects meaning after the gesture has chosen the ownership or members. */
export function createDialog(data: WebDataSource) {
  const dialog = document.createElement('dialog')
  dialog.id = 'create-dialog'
  dialog.className = 'verb-dialog'
  dialog.innerHTML = '<form class="write-form"><h1></h1><label>Name<input name="name" required></label><div data-overview></div></form>'
  document.body.append(dialog)

  const form = dialog.querySelector('form')!
  const name = form.elements.namedItem('name') as HTMLInputElement
  const overviewSlot = form.querySelector<HTMLElement>('[data-overview]')!
  const overviewEditor = createMarkdownEditorField({ name: 'overview', label: 'Overview' })
  overviewSlot.append(overviewEditor.element)

  // A draft is saved. A group gets its own label when the dialog opens for one.
  const approval = approvalBar('Save')
  form.append(approval.bar)
  let creation: Creation | undefined
  approval.cancel.addEventListener('click', () => dialog.close())
  form.addEventListener('submit', async event => {
    event.preventDefault()
    const created = creation
    if (created === undefined) return
    const outcome = await approval.approve(() => created.kind === 'group'
      ? data.add!({ thing: 'group', name: name.value, members: created.members })
      : data.draft!({ kind: created.kind, name: name.value, parent: created.parent, overview: overviewEditor.getValue() }))
    if (outcome === 'stored') dialog.close()
  })
  return {
    close: () => dialog.close(),
    open(next: Creation): void {
      creation = next
      form.reset()
      overviewEditor.setValue('')
      overviewEditor.setMode(readSavedEditorMode())
      approval.clear()
      approval.approveButton.textContent = next.kind === 'group' ? 'Create group' : 'Save'
      form.querySelector('h1')!.textContent = next.kind === 'group' ? `Group ${next.members.length} components`
        : `Draft ${next.kind}${next.parentTitle === undefined ? '' : ` in ${next.parentTitle}`}`
      overviewSlot.hidden = next.kind === 'group'
      dialog.showModal()
      name.focus()
    },
  }
}
