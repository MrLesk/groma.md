import { GROMA_ACCENT } from '../../../brand.ts'
import { COLOR_NAMES } from '../../../colors.ts'
import { bundledTheme, bundledThemes } from '../../../themes/bundled.ts'
import type { ThemeDefinition } from '../../../themes/definition.ts'

/** Shared typography for the interactive map and its published cover. */
export const webFontFamily = "'DejaVu Sans Mono', monospace"

/** Shared sRGB mixing for explicit SVG colours and the web theme's graph paper. */
export function mixColour(paper: string, ink: string, share: number): string {
  const channel = (colour: string, index: number) => Number.parseInt(colour.slice(index, index + 2), 16)
  const channels = [1, 3, 5].map(index => Math.round(channel(paper, index) * (1 - share) + channel(ink, index) * share)
    .toString(16).padStart(2, '0')).join('')
  return `#${channels}`
}

/** Brand signals shared by every theme. */
export const accent = GROMA_ACCENT
/** Dark foreground for saturated accent and work-marker surfaces. */
export const onColour = '#020B12'

/** One theme as the CSS variables the page and the map read. */
export function cssBlock({ palette, chromeOpacity }: ThemeDefinition): string {
  return `
  --paper: ${palette.paper};
  --ink: ${palette.ink};
  --muted: ${palette.muted};
  --hairline: ${palette.hairline};
  --hover: ${palette.hover};
  --accent: ${accent};
  --accent-text: ${palette.accentText};
  --highlight: ${palette.highlight};
  --highlight-text: ${palette.highlightText};
  --on-colour: ${onColour};
  --map-line: ${palette.line};
  --map-hatch: ${palette.hatch};
  --syntax-comment: ${palette.syntaxComment};
  --syntax-function: ${palette.syntaxFunction};
  --syntax-keyword: ${palette.syntaxKeyword};
  --syntax-number: ${palette.syntaxNumber};
  --syntax-string: ${palette.syntaxString};
  --syntax-type: ${palette.syntaxType};
  --diff-added: ${palette.diffAdded};
  --diff-modified: ${palette.diffModified};
  --diff-removed: ${palette.diffRemoved};
  --map-grid: ${mixColour(palette.paper, palette.line, 0.12)};
  --map-grid-major: ${mixColour(palette.paper, palette.line, 0.2)};
  --chrome-surface: color-mix(in srgb, var(--paper) ${Math.round(chromeOpacity * 100)}%, transparent);
${COLOR_NAMES.map(name => `  --color-${name}: ${palette.colors[name]};`).join('\n')}
`
}

/** Where the browser keeps the theme a person last chose on a map. */
export const THEME_STORAGE_KEY = 'groma.theme'

function mergedSetupThemes(extraThemes: readonly ThemeDefinition[] = []): ThemeDefinition[] {
  if (extraThemes.length === 0) return [...bundledThemes]
  const extraIds = new Set(extraThemes.map(theme => theme.id))
  return [...bundledThemes.filter(theme => !extraIds.has(theme.id)), ...extraThemes]
}

/**
 * The themes of a page that runs before project configuration exists (such as first-run setup), combining the bundled
 * themes with any ephemeral session themes passed to `groma web --theme-file`.
 */
export function setupThemesCss(extraThemes: readonly ThemeDefinition[] = []): string {
  const themes = mergedSetupThemes(extraThemes)
  return `
  :root { ${cssBlock(bundledTheme('light')!)} color-scheme: light; }
  @media (prefers-color-scheme: dark) { :root { ${cssBlock(bundledTheme('dark')!)} color-scheme: dark; } }
  ${themes.map(theme => `[data-theme="${theme.id}"] { ${cssBlock(theme)} color-scheme: ${theme.scheme}; }`).join('\n  ')}
`
}

export const bundledThemesCss = setupThemesCss()

const bundledThemeIds = JSON.stringify(bundledThemes.map(theme => theme.id))

/**
 * Page script for setup pages: applies an explicit `?theme=<id>` query parameter first (without touching localStorage),
 * else the saved bundled theme, and listens for live `{ gromaTheme }` updates when embedded inside Backlog.
 */
export function setupThemeScript(extraThemes: readonly ThemeDefinition[] = []): string {
  const allowedThemeIds = JSON.stringify(mergedSetupThemes(extraThemes).map(theme => theme.id))
  return `
  const setupAllowedThemes = ${allowedThemeIds};
  const setupParams = new URLSearchParams(location.search);
  const queryTheme = setupParams.get('theme');
  const savedTheme = localStorage.getItem('${THEME_STORAGE_KEY}');
  if (queryTheme && setupAllowedThemes.includes(queryTheme)) {
    document.documentElement.dataset.theme = queryTheme;
  } else if (${bundledThemeIds}.includes(savedTheme)) {
    document.documentElement.dataset.theme = savedTheme;
  }
  if (window.parent !== window && setupParams.get('embed') === 'backlog') {
    window.addEventListener('message', event => {
      if (event.source !== window.parent || event.origin !== window.location.origin) return;
      const nextTheme = event.data && typeof event.data.gromaTheme === 'string' ? event.data.gromaTheme : null;
      if (nextTheme && setupAllowedThemes.includes(nextTheme)) {
        document.documentElement.dataset.theme = nextTheme;
      }
    });
  }
`
}

export const savedThemeScript = setupThemeScript()
