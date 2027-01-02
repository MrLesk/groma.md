/** A pointer that only crosses the bar opens nothing, and one that slips off its edge for a moment closes nothing. */
const OPENS_AFTER = 90
const CLOSES_AFTER = 220

function middle(element: Element): number {
  const box = element.getBoundingClientRect()
  return box.left + box.width / 2
}

/**
 * The names under the icons of the drawing bar. They open while the pointer rests on an icon or the keyboard is on one,
 * and stay until it leaves the bar. The icons move apart to make room, but the one that opened the names stays in place,
 * so nobody has to follow a button that runs away. The styles in bar.ts read `data-names`, `--aside` and `--far`.
 */
export function bindBarNames(bar: HTMLElement) {
  let firstChoice = true
  const tools = [...bar.querySelectorAll<HTMLElement>('.tool')]
  let waiting: ReturnType<typeof setTimeout> | undefined
  const later = (act: () => void, wait: number): void => { clearTimeout(waiting); waiting = setTimeout(act, wait) }
  const toolAt = (target: EventTarget | null): HTMLElement | undefined => tools.find(tool => tool.contains(target as Node | null))

  /** How far the open bar has to step aside so that `tool` stays where it is, measured without showing it. */
  function stepAside(tool: HTMLElement): number {
    const before = middle(tool)
    bar.style.transition = 'none'
    bar.style.setProperty('--aside', '0px')
    bar.toggleAttribute('data-names', true)
    const moved = middle(tool) - before
    bar.toggleAttribute('data-names', false)
    // Reading a box makes the browser take the closed state before transitions run again.
    bar.getBoundingClientRect()
    bar.style.transition = ''
    return -moved
  }

  function open(tool: HTMLElement): void {
    const isClosed = Number(getComputedStyle(bar).getPropertyValue('--open')) === 0
    if (!firstChoice && isClosed) {
      bar.style.setProperty('--aside', `${stepAside(tool)}px`)
      // The names come in a wave that starts at this icon.
      const start = tools.indexOf(tool)
      for (const [index, each] of tools.entries()) {
        each.style.setProperty('--far', String(Math.abs(index - start)))
      }
    }
    bar.toggleAttribute('data-names', true)
  }

  function close(): void {
    clearTimeout(waiting)
    bar.toggleAttribute('data-names', firstChoice)
  }

  bar.addEventListener('pointerover', event => {
    clearTimeout(waiting)
    const tool = toolAt(event.target)
    if (tool !== undefined && event.pointerType !== 'touch') later(() => open(tool), OPENS_AFTER)
  })
  bar.addEventListener('pointerleave', () => later(close, CLOSES_AFTER))
  bar.addEventListener('focusin', event => {
    const tool = toolAt(event.target)
    if (tool?.matches(':focus-visible')) open(tool)
  })
  bar.addEventListener('focusout', event => {
    if (!bar.contains(event.relatedTarget as Node | null) && !bar.matches(':hover')) close()
  })
  return {
    begin(): void {
      firstChoice = true
      bar.style.setProperty('--aside', '0px')
      bar.toggleAttribute('data-names', true)
    },
    chosen(): void {
      if (!firstChoice) return
      firstChoice = false
      if (!bar.matches(':hover, :has(:focus-visible)')) close()
    },
    close(): void {
      firstChoice = false
      close()
    },
  }
}
