/** The button of a floating bar that opens a menu below it. `icon` is the inside of a 24 by 24 SVG. */
export function menuButton(label: string, icon: string): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'menu-button'
  button.setAttribute('aria-expanded', 'false')
  const name = document.createElement('span')
  name.textContent = label
  button.append(name)
  button.insertAdjacentHTML('afterbegin',
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">${icon}</svg>`)
  return button
}

/** One rounded surface for the camera tabs and the tasks bar over the map. */
export const floatingBarCss = `
  .floating-map-bar {
    display: flex; align-items: center; border-radius: 28px;
    background: var(--chrome-surface); border: 1px solid color-mix(in srgb, var(--ink) 8%, transparent);
    backdrop-filter: blur(14px); box-shadow: 0 4px 8px rgba(0, 0, 0, 0.05);
    white-space: nowrap;
  }
  /* A bar whose button opens a menu, such as Drafts and Tags. */
  .menu-bar { width: fit-content; max-width: 100%; height: 46px; padding: 5px; gap: 6px; pointer-events: auto; }
  .menu-button {
    flex: none; display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px;
    border: 0; border-radius: 20px;
  }
  .menu-button svg { width: 15px; height: 15px; }
  .menu-button::after { content: ''; width: 5px; height: 5px; margin: -2px 2px 0; border: solid var(--muted); border-width: 0 1px 1px 0; transform: rotate(45deg); }
  .menu-button:hover, .menu-button[aria-expanded="true"] { background: var(--hover); }
  /* The menu itself is an anchored popover that lies on the map, so nothing shines through it. */
  .anchored-popover.map-menu {
    left: 0; right: auto; width: min(340px, 100%);
    max-height: min(460px, calc(100dvh - var(--chrome-inset, 0px) - 144px));
    background: var(--paper); pointer-events: auto;
  }
  @container (max-width: 360px) {
    .menu-button { padding-inline: 8px; }
  }
  @container (max-width: 300px) {
    .menu-bar { gap: 3px; padding-inline: 3px; }
    .menu-button { gap: 3px; padding-inline: 6px; }
  }
`
