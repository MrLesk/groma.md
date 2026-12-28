import type { ArchitectureGraph, StaleRelationship } from '../../../types.ts'
import { node } from '../atoms/text.ts'
import { approvalBar } from '../atoms/write-form.ts'
import type { WebDataSource } from '../data.ts'

type Writers = Required<Pick<WebDataSource, 'edit' | 'remove'>>

function replacementFiles(world: ArchitectureGraph, projectKey?: string): string[] {
  const files: string[] = []
  for (const element of world.elements) {
    if (projectKey && (element.projectKey ?? 'root') !== projectKey) continue
    for (const { file, lines } of element.code) {
      if (lines === 0) continue
      files.push(element.projectKey && projectKey ? file.slice(projectKey.length + 1) : file)
    }
  }
  return files.sort()
}

function replacement(form: HTMLFormElement, label: string, original: string, files: readonly string[]): HTMLInputElement {
  const field = node('label', label)
  const input = node('input')
  input.setAttribute('list', 'replacement-files')
  input.placeholder = original
  input.required = true
  input.spellcheck = false
  input.addEventListener('input', () => {
    input.setCustomValidity(files.includes(input.value.trim()) ? '' : 'Choose a source file that has an owner on this map.')
  })
  field.append(input)
  form.append(field)
  return input
}

/** The review list only opens this dialog. Its approval bar owns the write and any error. */
export function openLinkRepair(world: ArchitectureGraph, row: StaleRelationship, remove: boolean, writers: Writers) {
  const dialog = node('dialog', '', 'verb-dialog link-repair')
  const form = node('form', '', 'write-form')
  const title = node('h1', remove ? 'Remove relationship?' : 'Replace file link')
  title.id = 'repair-title'
  dialog.setAttribute('aria-labelledby', title.id)
  form.append(title, node('strong', row.description), node('code', `${row.source} → ${row.target}`))

  let source: HTMLInputElement | undefined
  let target: HTMLInputElement | undefined
  if (!remove) {
    const files = replacementFiles(world, row.projectKey)
    const list = node('datalist')
    list.id = 'replacement-files'
    for (const file of files) list.append(new Option(file, file))
    form.append(list)
    if (row.sourceIssue) source = replacement(form, 'New source file', row.source, files)
    if (row.targetIssue) target = replacement(form, 'New target file', row.target, files)
  }

  const approval = approvalBar(remove ? 'Remove' : 'Save')
  form.append(approval.bar)
  approval.cancel.addEventListener('click', () => dialog.close())
  form.addEventListener('submit', async event => {
    event.preventDefault()
    const pair = { id: row.source, relation: row.target, relationProject: row.projectKey ?? null }
    const result = await approval.approve(() => remove
      ? writers.remove(pair)
      : writers.edit({ ...pair, newSource: source?.value.trim(), newTarget: target?.value.trim() }))
    if (result === 'stored') dialog.close()
  })

  dialog.append(form)
  dialog.addEventListener('keydown', event => event.stopPropagation())
  dialog.addEventListener('close', () => dialog.remove())
  document.body.append(dialog)
  dialog.showModal()
}
