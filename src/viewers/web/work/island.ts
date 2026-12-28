import type { WorkPin } from '../../../work/pins.ts'
import type { WorkSnapshot } from '../../../types.ts'
import type { Tip } from '../organisms/tip.ts'
import { BACKLOG_MARK } from './backlog-mark.ts'
import { fillWorkBadge, finishingWorkKeys, WORK_BADGE, WORK_BADGE_FINISH_MS } from './badge.ts'
import { preservedWorkStatuses, shownWorkStatuses, toggleWorkStatus, workStatusFilters } from '../../../work/status-filter.ts'
import type { WorkStatusFilterState } from '../../../work/status-filter.ts'
import { createWorkSummary, workSummaryCss } from './summary.ts'

const icon = (paths: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
const EYE_MARK = icon('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>')
/** Points up while folded, the way the island opens; the open island turns it down. */
const CHEVRON = icon('<path d="M6 15l6-6 6 6"/>')

export const workCss = `
  ${workSummaryCss}
  /*
   * Centred by margins, not by a translate: a fractional transform would resample the blurred layer and soften the text.
   * Placed from the map, which fills the window, so the island adds an embedding page's chrome inset itself.
   */
  #work {
    --window-inset: var(--chrome-inset, 0px);
    position: absolute; left: 0; right: 0; bottom: calc(12px + var(--window-inset)); margin: 0 auto; width: fit-content; box-sizing: border-box; max-width: calc(100% - 24px);
    gap: 10px; padding: 6px 12px; overflow: hidden;
  }
  #work[hidden] { display: none; }
  #work .content { display: contents; }
  /* Leave the fold button outside both scrollers. When the chips would be squeezed out, give them a row. */
  #work.open .content { display: flex; flex-wrap: wrap; align-items: center; gap: 0 10px; min-width: 0; }
  #work .filters { display: flex; align-items: center; gap: 8px; max-width: 100%; overflow-x: auto; }
  #work .strip:not(:empty) { flex: 1 1 11rem; }
  #work .strip:empty { display: none; }
  #work svg { width: 18px; height: 18px; flex: none; }
  #work .label .backlog-mark { filter: grayscale(1); }
  #work .divider { width: 1px; height: 24px; background: var(--hairline); flex: none; }
  #work button { display: flex; align-items: center; gap: 6px; border: 0; background: transparent; padding: 4px; border-radius: 14px; }
  #work .label { display: flex; align-items: center; gap: 8px; padding-left: 4px; font-weight: 600; }
  #work .label .backlog-mark { width: 29px; height: 36px; }
  #work .toggle, #work .chip { height: 38px; border-radius: 20px; }
  #work .toggle { padding: 4px 8px; border: 1px solid var(--hairline); color: var(--muted); }
  #work .toggle[aria-pressed="true"] { color: var(--highlight-text); border-color: var(--highlight); }
  #work .toggle:disabled { opacity: 0.5; cursor: default; }
  /*
   * The tasks switch is the Backlog mark as a button. While tasks are on the mark is lit: its image
   * only gives the shape, and the theme's highlight colour fills it. While they are off it is the grey image.
   */
  #work .tasks-switch { padding: 0; border-radius: 6px; }
  #work .tasks-switch[aria-pressed="true"] .backlog-mark { background: var(--highlight); mask: var(--backlog-mark-image) center / contain no-repeat; filter: none; }
  #work .strip { display: flex; align-items: flex-start; gap: 8px; overflow-x: auto; overflow-y: hidden; box-sizing: border-box; height: 54px; padding: 5px 0 0; min-width: 0; }
  #work .chip {
    flex: none; gap: 8px; padding: 4px 10px 4px 4px; border: 1px solid var(--hairline);
    font-size: 10px; letter-spacing: 0.08em; filter: grayscale(1);
  }
  #work .chip:hover { border-color: var(--ink); }
  #work .chip.active { filter: none; border-color: var(--highlight); color: var(--highlight-text); }
  #work .chip .badge { width: 28px; height: 28px; }
  #work .chip .badge .card { inset: 3px; }
  #work .chip .badge .face { font-size: 8px; }
  #work .chip .badge .ring { width: 100%; height: 100%; }
  #work .chip .badge .face svg { width: 12px; height: 12px; }
  #work .chip .badge .ring circle { stroke-width: 4; }
  #work .chip.work-done { --pin: var(--muted); }
  #work .chip.selected { font-weight: 700; }
  #work .fold svg { transition: transform 0.3s ease; }
  #work.open .fold svg { transform: rotate(180deg); }
  @media (prefers-reduced-motion: reduce) {
    #work .fold svg { transition: none; }
  }
`

export interface WorkIsland {
  /** Rebuilds the island for these pins; it stays visible while Backlog has a configured workflow. */
  paint(pins: readonly WorkPin[], work: WorkSnapshot): void
  /** Colours the chips of the active tasks, greyscale otherwise, marks those of the selected task (always one of the active ones) and scrolls the first into view. */
  activate(active: readonly string[], selected: string | undefined): void
  /** False while the tasks switch is off: the map then draws no pin and no task highlight. */
  readonly tasksShown: boolean
  /** Top edge of the task bar in viewport pixels. */
  readonly top: number
}

/** What the task island asks of the map it floats over. */
export interface WorkIslandMap {
  /** Activates the task of a clicked chip, or deactivates it. */
  toggleTask(pin: WorkPin): void
  /**
   * Shows the pins in these statuses and hides the rest. While the tasks switch is off there is no status and
   * `tasksShown` is false, which also takes off a pin that is still finishing.
   */
  showStatuses(statuses: readonly string[], tasksShown: boolean): void
  /** Paints the task highlights again after the tasks switch turned them off or on. */
  paintTaskHighlights(): void
}

function button(className: string, html: string, onClick: () => void): HTMLButtonElement {
  const node = document.createElement('button')
  node.type = 'button'
  node.className = className
  node.innerHTML = html
  node.addEventListener('click', onClick)
  return node
}

function chip(pin: WorkPin, finishingAt: number | undefined, onToggle: (pin: WorkPin) => void, tip: Tip): HTMLButtonElement {
  const node = button('chip', `${WORK_BADGE}<span>${pin.taskLabel}</span>`, () => onToggle(pin))
  node.dataset.task = pin.taskId
  node.style.setProperty('--pin', pin.colour)
  node.dataset.tip = `${pin.assignee ?? 'Unassigned'} · ${pin.title}`
  tip.attach(node)
  fillWorkBadge(node, pin, finishingAt)
  return node
}

/**
 * The Backlog task island at the map's bottom centre: a pill that unfolds into
 * the label, the configured statuses that have pins and the chip strip. It starts
 * folded with the workflow statuses other than the default and terminal ones
 * shown, and keeps its fold and filters across repaints;
 * clicking a chip toggles its task. The Backlog mark, in the pill and in the
 * label, is the tasks switch: one click takes every task off the map and the
 * next brings them back with the status filters as they were. The persistent
 * fold control turns while final-size content is clipped out and back in, so
 * text is never scaled.
 */
export function createWorkIsland(host: HTMLElement, map: WorkIslandMap, tip: Tip): WorkIsland {
  const island = document.createElement('div')
  island.id = 'work'
  island.className = 'floating-map-bar'
  island.hidden = true
  const content = document.createElement('div')
  content.className = 'content'
  let pins: readonly WorkPin[] = []
  let work: WorkSnapshot = { statuses: [], defaultStatus: '', items: [] }
  const summary = createWorkSummary(tip)
  let statusFilters: WorkStatusFilterState | undefined
  /** The tasks switch. It stands beside the status filters and never changes them, so they are still there when tasks return. */
  let tasksShown = true
  /** Completion start times keep the flip, hold and fade continuous across rebuilds. */
  const finishing = new Map<string, number>()
  let open = false
  let active: readonly string[] = []
  let selected: string | undefined
  let foldRevision = 0
  let foldAnimation: Animation | undefined

  /** The statuses whose pins and chips are shown now. */
  const shownStatuses = (): readonly string[] => shownWorkStatuses(statusFilters?.enabled ?? [], tasksShown)
  /** Tells the map which pins to show. A status filter click, a tasks switch click and a live work update all end here. */
  const showOnMap = (): void => map.showStatuses(shownStatuses(), tasksShown)
  /** Whether a pin has a chip: its status is shown, or it is finishing. While tasks are off no pin has one. */
  const hasChip = (pin: WorkPin): boolean => tasksShown && (shownStatuses().includes(pin.status) || finishing.has(pin.key))

  const toggle = (status: string): HTMLButtonElement => {
    const pressed = statusFilters?.enabled.includes(status) ?? false
    const node = button('toggle', `${EYE_MARK}${status}`, () => {
      statusFilters = toggleWorkStatus(statusFilters!, status)
      showOnMap()
      rebuild()
    })
    node.setAttribute('aria-pressed', String(pressed))
    // While tasks are off a status filter shows its saved choice and cannot change it.
    node.disabled = !tasksShown
    return node
  }
  /** A click on the tasks switch: every task leaves the map, or returns to it. The status filters are not touched. */
  const toggleTasksShown = (): void => {
    tasksShown = !tasksShown
    showOnMap()
    rebuild()
    map.paintTaskHighlights()
  }
  /** A tasks switch without its mark; foldedSwitch and openLabel put the Backlog mark in. */
  const tasksSwitch = (): HTMLButtonElement => {
    const node = button('tasks-switch', '', toggleTasksShown)
    node.setAttribute('aria-pressed', String(tasksShown))
    return node
  }
  /** The folded island's switch holds the mark with its count. */
  const foldedSwitch = (): HTMLButtonElement => {
    const node = tasksSwitch()
    node.append(summary.element)
    return node
  }
  /** The open island's label; its Backlog mark is the same switch. */
  const openLabel = (): HTMLElement => {
    const node = tasksSwitch()
    node.innerHTML = BACKLOG_MARK
    node.setAttribute('aria-label', 'Backlog.md Tasks')
    const label = document.createElement('span')
    label.className = 'label'
    label.innerHTML = '<span>Backlog.md<br>Tasks</span>'
    label.prepend(node)
    return label
  }
  /** The island's changing content for the folded pill or open row. */
  const parts = (): Node[] => {
    if (!open) {
      const divider = document.createElement('span')
      divider.className = 'divider'
      return [foldedSwitch(), divider]
    }
    const strip = document.createElement('div')
    strip.className = 'strip'
    const order = new Map(work.statuses.map((status, index) => [status, index]))
    const statuses = shownStatuses()
    const shown = pins.filter(hasChip)
    shown.sort((left, right) => order.get(left.status)! - order.get(right.status)!)
    strip.append(...shown.map(pin => {
      const node = chip(pin, finishing.get(pin.key), map.toggleTask, tip)
      node.classList.toggle('work-disappearing', finishing.has(pin.key) && !statuses.includes(pin.status))
      return node
    }))
    const filters = document.createElement('div')
    filters.className = 'filters'
    filters.append(openLabel(), ...statusFilters!.available.map(toggle))
    return [filters, strip]
  }
  /** Colours the active tasks' chips, marks the selected task's and scrolls the strip to centre the first of those when it lies outside the visible part. */
  const mark = (): void => {
    for (const chip of island.querySelectorAll<HTMLElement>('.chip')) {
      chip.classList.toggle('active', active.includes(chip.dataset.task!))
      chip.classList.toggle('selected', chip.dataset.task === selected)
    }
    const chip = island.querySelector<HTMLElement>('.chip.selected')
    if (chip === null) return
    const strip = chip.parentElement!
    const box = strip.getBoundingClientRect()
    const { left, right } = chip.getBoundingClientRect()
    if (left >= box.left && right <= box.right) return
    strip.scrollBy({ left: (left + right - box.left - box.right) / 2, behavior: 'smooth' })
  }
  /** Rebuilds only changing content; the disclosure control remains the same DOM node. */
  const rebuild = (): void => {
    const scrolled = island.querySelector('.strip')?.scrollLeft ?? 0
    foldAnimation?.cancel()
    foldAnimation = undefined
    foldRevision += 1
    content.replaceChildren(...parts())
    island.hidden = work.statuses.length === 0
    island.classList.toggle('open', open)
    // the strip stays where it was, so a repaint moves it only to reveal a selected chip
    island.querySelector('.strip')?.scrollTo(scrolled, 0)
    mark()
    summary.update(pins, work, { enabled: statusFilters?.enabled ?? [], folded: !open, tasksShown })
  }
  const fold = button('fold', CHEVRON, () => {
    open = !open
    island.classList.toggle('open', open)
    updateFoldLabel()
    const revision = ++foldRevision
    foldAnimation?.cancel()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      rebuild()
      return
    }
    const cover = island.animate(
      [
        { clipPath: 'inset(0 round 28px)', opacity: 1 },
        { clipPath: 'inset(0 46% round 28px)', opacity: 0.25 },
      ],
      { duration: 120, easing: 'ease-in', fill: 'forwards' },
    )
    foldAnimation = cover
    cover.finished.then(() => {
      if (revision !== foldRevision) return
      content.replaceChildren(...parts())
      mark()
      cover.cancel()
      foldAnimation = island.animate(
        [
          { clipPath: 'inset(0 46% round 28px)', opacity: 0.25 },
          { clipPath: 'inset(0 round 28px)', opacity: 1 },
        ],
        { duration: 160, easing: 'ease-out' },
      )
    }).catch(() => undefined)
  })
  function updateFoldLabel() {
    fold.setAttribute('aria-expanded', String(open))
    fold.setAttribute('aria-label', open ? 'Collapse task bar' : 'Expand task bar')
  }
  updateFoldLabel()
  island.append(content, fold)
  host.append(island)
  return {
    paint(nextPins, nextWork) {
      const visible = new Set(open ? pins.filter(hasChip).map(pin => pin.key) : [])
      const started = finishingWorkKeys(pins, nextPins)
      for (const key of started) {
        if (visible.has(key)) {
          finishing.set(key, Date.now())
        } else started.delete(key)
      }
      const enabled = preservedWorkStatuses(work.statuses, statusFilters?.enabled)
      pins = nextPins
      work = nextWork
      statusFilters = workStatusFilters(
        work.statuses,
        work.defaultStatus,
        pins.map(pin => pin.status),
        enabled,
      )
      showOnMap()
      rebuild()
      if (started.size > 0) setTimeout(() => {
        for (const key of started) finishing.delete(key)
        rebuild()
      }, WORK_BADGE_FINISH_MS)
    },
    activate(nextActive, nextSelected) {
      active = nextActive
      selected = nextSelected
      mark()
    },
    get tasksShown() { return tasksShown },
    get top() { return island.getBoundingClientRect().top },
  }
}
