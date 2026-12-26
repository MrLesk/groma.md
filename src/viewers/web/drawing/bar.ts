import { DraftConflict } from '../../../authoring-conflict.ts'
import { node } from '../atoms/text.ts'
import { approvalBar } from '../atoms/write-form.ts'
import { bindBarNames } from './bar-names.ts'
import { TOOLS, type Tool } from './tools.ts'

export interface BarActions {
  choose(tool: Tool): void
  undo(): void
  redo(): void
  previewTitle(title: string): void
  rename(title: string): void
  cancel(): void
  /** Stores the drawing. A refusal shows its message in the bar and leaves the drawing open. */
  save(): Promise<void>
  /** The drawing is on its way to being stored, or that has ended. The bar itself waits meanwhile. */
  onSaving(isSaving: boolean): void
}

export interface BarState {
  tool: Tool
  /** The name of the draft, empty until the person gives it one. */
  title: string
  canUndo: boolean
  canRedo: boolean
  canSave: boolean
  needsReapproval: boolean
}

function toolButton({ name, label, key, icon }: { name: string; label: string; key: string; icon: string }, act: () => void): HTMLButtonElement {
  const button = node('button', '', 'tool')
  button.type = 'button'
  button.setAttribute('aria-label', label)
  button.setAttribute('aria-keyshortcuts', key)
  button.style.setProperty('--letters', String(name.length))
  const mark = node('span', '', 'mark')
  mark.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg>`
  const word = node('span', name, 'name')
  word.ariaHidden = 'true'
  button.append(mark, word)
  button.addEventListener('click', act)
  return button
}

const undoIcon = '<path d="M9 4.5 4.5 9 9 13.5M5 9h9a5 5 0 0 1 0 10h-2"/>'
const redoIcon = '<path d="m15 4.5 4.5 4.5-4.5 4.5M19 9h-9a5 5 0 0 0 0 10h2"/>'

/**
 * Everything needed to draw, and the approval of what was drawn. While it is open the map is one write view, and this is
 * its form: the name is its field, and Save and Cancel are the approval bar of every form that writes.
 */
export function createDrawBar(page: HTMLElement, actions: BarActions) {
  const space = node('div')
  space.id = 'draw-space'
  const bar = node('form', '', 'floating-map-bar write-form')
  bar.id = 'draw-bar'
  bar.hidden = true
  bar.setAttribute('aria-label', 'Drawing')
  const tools = TOOLS.map(item => ({ ...item, button: toolButton(item, () => actions.choose(item.tool)) }))
  const [select, ...others] = tools.map(({ button }) => button)
  const connect = others.pop()!
  const undo = toolButton({ name: 'Undo', label: 'Undo', key: 'Meta+Z', icon: undoIcon }, actions.undo)
  const redo = toolButton({ name: 'Redo', label: 'Redo', key: 'Shift+Meta+Z', icon: redoIcon }, actions.redo)
  const title = node('input', '', 'title')
  title.placeholder = 'Name this draft'
  title.setAttribute('aria-label', 'Draft name')
  const approval = approvalBar('Save', actions.onSaving)
  const rule = (): HTMLElement => node('span', '', 'rule')
  const toolRow = node('div', '', 'tools')
  toolRow.append(select!, rule(), ...others, rule(), connect)
  const steps = node('div', '', 'steps')
  steps.append(rule(), undo, redo, rule())
  const cue = node('div', '', 'cue')
  cue.setAttribute('role', 'status')
  const drag = node('span', 'Drag from source to destination')
  const warning = node('span', 'Saving will require approval again')
  cue.append(drag, warning)
  bar.append(cue, toolRow, steps, title, approval.bar)
  space.append(bar)
  page.append(space)
  const names = bindBarNames(bar)

  // The drawing keeps the page it opened. Retrying against that same page cannot resolve a conflict.
  let conflict = false
  async function save(): Promise<void> {
    try {
      await actions.save()
    } catch (error) {
      if (error instanceof DraftConflict) {
        conflict = true
        warning.hidden = true
        approval.approveButton.disabled = true
      }
      throw error
    }
  }

  function clearMissing(): void {
    if (title.hasAttribute('aria-invalid') && title.value.trim() !== '') {
      title.removeAttribute('aria-invalid')
      approval.clear()
    }
  }

  title.addEventListener('input', () => {
    clearMissing()
    actions.previewTitle(title.value.trim())
  })
  title.addEventListener('change', () => actions.rename(title.value.trim()))
  approval.cancel.addEventListener('click', actions.cancel)
  bar.addEventListener('submit', event => {
    event.preventDefault()
    if (conflict) return
    // Enter in the field comes before its change event.
    title.blur()
    if (title.value.trim() === '') {
      title.setAttribute('aria-invalid', 'true')
      approval.showError('Draft name required')
      title.focus()
    } else void approval.approve(save)
  })

  return {
    /** True while the drawing is on its way to being stored. */
    get isSaving(): boolean { return approval.writing },
    /** `isFocused` puts the keyboard on the first tool. */
    show(isFocused: boolean): void {
      approval.clear()
      title.removeAttribute('aria-invalid')
      conflict = false
      names.begin()
      bar.hidden = false
      if (isFocused) select!.focus()
    },
    chosen: names.chosen,
    hide(): void {
      names.close()
      bar.hidden = true
    },
    paint(state: BarState): void {
      for (const { tool, button } of tools) button.setAttribute('aria-pressed', String(tool === state.tool))
      undo.disabled = !state.canUndo
      redo.disabled = !state.canRedo
      approval.approveButton.disabled = conflict || !state.canSave
      drag.hidden = state.tool !== 'connect'
      warning.hidden = conflict || !state.needsReapproval
      if (document.activeElement !== title) title.value = state.title
      clearMissing()
    },
  }
}

export const drawBarCss = `
  /* The room between the panes, where the bar stands in the middle. */
  #draw-space { position: absolute; bottom: 12px; z-index: 9; display: flex; justify-content: center; container: draw-space / inline-size; pointer-events: none; }
  /* One number from 0 to 1 opens the bar: its height, the room between the icons and its step aside all follow it. */
  @property --open { syntax: '<number>'; inherits: true; initial-value: 0; }
  /* The same number for the room alone. Where the space is too narrow to spread in, the icons always stand apart. */
  @property --apart { syntax: '<number>'; inherits: true; initial-value: 0; }
  #draw-bar {
    --icon: 38px; --name-row: 16px; --spread: max(var(--open), var(--apart)); --glide: cubic-bezier(.32, .72, 0, 1);
    display: grid; grid-template: 'cue cue cue cue' 'error error error error' 'tools steps title buttons'; align-items: start;
    max-width: 100%; padding: 6px; border-radius: 26px; pointer-events: auto;
    /* It opens downwards, so the icons keep their height. */
    margin-bottom: calc(var(--name-row) * (1 - var(--open))); translate: calc(var(--aside, 0px) * var(--open)) 0;
    /* Closing, the names go first and the icons follow, so names never run into each other. */
    transition: --open 320ms var(--glide) 60ms, --apart var(--chrome-motion) var(--chrome-ease);
    animation: draw-bar-in 260ms var(--chrome-ease);
    background: color-mix(in srgb, var(--paper) 88%, transparent); border-color: color-mix(in srgb, var(--ink) 16%, transparent);
  }
  @keyframes draw-bar-in { from { opacity: 0; transform: translateY(14px); } }
  /* The same entrance once more: only an animation of another name plays when the bar folds into two rows. */
  @keyframes draw-bar-folds { from { opacity: 0; transform: translateY(14px); } }
  #draw-bar[hidden], body.hud-hidden #draw-bar { display: none; }
  #draw-bar[data-names] { --open: 1; transition: --open 440ms var(--glide); }
  #draw-bar :is(.tools, .steps) { display: flex; gap: 2px; }
  #draw-bar .tools { grid-area: tools; flex-wrap: wrap; justify-content: center; }
  #draw-bar .steps { grid-area: steps; }
  #draw-bar .rule { width: 1px; height: 22px; margin: 8px calc(6px - 4px * var(--spread)); background: var(--hairline); flex: none; }
  #draw-bar .tool {
    --named: max(var(--icon), calc(var(--letters) * 1ch + 6px));
    display: flex; flex-direction: column; align-items: center; flex: none; padding: 0; border: 0; border-radius: 12px; color: var(--muted); font-size: 11px;
    width: calc(var(--icon) + (var(--named) - var(--icon)) * var(--spread)); height: calc(var(--icon) + var(--name-row) * var(--open));
    transition: color 160ms ease;
  }
  #draw-bar .mark {
    display: grid; place-items: center; flex: none; width: var(--icon); height: var(--icon); border-radius: 50%;
    transition: background 160ms ease, color 160ms ease;
  }
  #draw-bar .tool svg { width: 19px; height: 19px; }
  #draw-bar .tool:is(:hover, :focus-visible):not(:disabled) { color: var(--ink); }
  #draw-bar .tool:hover:not(:disabled, [aria-pressed="true"]) .mark { background: var(--hover); }
  #draw-bar .tool[aria-pressed="true"] { color: var(--ink); }
  #draw-bar .tool[aria-pressed="true"] .mark { background: var(--ink); color: var(--paper); }
  #draw-bar .tool:disabled { opacity: .32; cursor: default; }
  #draw-bar .name {
    line-height: var(--name-row); white-space: nowrap; opacity: 0; translate: 0 -8px;
    transition: opacity 90ms ease-out, translate 160ms ease;
  }
  #draw-bar[data-names] .name {
    --wait: calc(70ms + var(--far, 0) * 28ms); opacity: 1; translate: none;
    transition: opacity 220ms ease var(--wait), translate 420ms var(--chrome-ease) var(--wait);
  }
  #draw-bar .title {
    grid-area: title; width: 134px; height: 34px; margin: 2px 6px 2px 0; border: 0; border-radius: 17px; padding: 0 12px; background: transparent; font: inherit;
  }
  #draw-bar .title:is(:hover, :focus) { background: var(--hover); outline: 0; }
  #draw-bar .title[aria-invalid] { box-shadow: inset 0 0 0 1.5px var(--diff-removed); }
  #draw-bar .cue { grid-area: cue; display: flex; flex-wrap: wrap; justify-content: space-between; white-space: normal; }
  #draw-bar .cue span { padding: 4px 12px; }
  #draw-bar .cue span:last-child { margin-left: auto; }
  #draw-bar .approval-bar { display: contents; }
  /* The message of a refused Save never makes the bar wider. */
  #draw-bar .approval-bar .error { grid-area: error; width: 0; min-width: 100%; padding: 4px 12px; white-space: pre-line; }
  #draw-bar .approval-bar .buttons { grid-area: buttons; gap: 6px; margin: 2px 0; }
  #draw-bar .approval-bar button { height: 34px; border-radius: 17px; padding: 0 14px; }
  @container draw-space (max-width: 880px) { #draw-bar { --apart: 1; } }
  /* Too narrow for one row: the tools get a row of their own, and the names still have the room below them. */
  @container draw-space (max-width: 790px) {
    #draw-bar { grid-template: 'cue cue cue' 'error error error' 'steps title buttons' 'tools tools tools' / auto minmax(0, 1fr) auto; row-gap: 2px; animation-name: draw-bar-folds; }
    #draw-bar .title { width: calc(100% - 6px); min-width: 0; }
    #draw-bar .steps :is(.rule, .name) { display: none; }
    #draw-bar .steps .tool { height: var(--icon); }
  }
  @container draw-space (max-width: 420px) {
    #draw-bar { --icon: 36px; }
    #draw-bar .tool { --named: max(var(--icon), calc(var(--letters) * 1ch + 3px)); font-size: 9.5px; }
    #draw-bar .tools { gap: 0; }
    #draw-bar .approval-bar button { padding: 0 8px; }
    #draw-bar .title { padding: 0 6px; }
  }
  /* A finger cannot hover, so there the names are always open. */
  @media (hover: none) {
    #draw-bar { --open: 1; }
    #draw-bar .name { opacity: 1; translate: none; }
  }
  @media (prefers-reduced-motion: reduce) {
    #draw-bar { animation: none; }
    #draw-space, #draw-bar, #draw-bar[data-names], #draw-bar :is(.tool, .mark, .name), #draw-bar[data-names] .name { transition: none; }
  }
`
