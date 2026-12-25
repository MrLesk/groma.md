/**
 * An experiment beside `groma view`: the architecture of the project in the current directory drawn as cards
 * with ports and wires, on terminal cells. A card is an element, a port row is one end of a wire, and a wire is
 * every relationship between two cards. `groma view` is not involved and does not change.
 *
 * It reads the `groma/` directory as it is and does not scan. Run it from the project's root:
 *
 *   bun scripts/card-map/main.ts view [--theme dark|light]          walk the map in this terminal
 *   bun scripts/card-map/main.ts stats                              size and routing numbers of every depth
 *   bun scripts/card-map/main.ts svg <depth> <file> [--theme ...]   one whole depth as a picture
 *
 * A depth is `root` or the id of a container. `view` follows the terminal's light or dark theme unless
 * `--theme` fixes it; `svg` draws dark unless told otherwise.
 *
 * From architecture to picture, one folder per step:
 *
 *   types.ts   the input (`MapSource`) and one placed depth (`CardMapDepth`), which every later step reads
 *   place/     what a depth draws and where it stands, in cells
 *   route/     the path of every wire and the place of its words
 *   paint/     cells with a glyph, an ink and a fill, in a dark and a light palette
 *   show/      the cells in a terminal, or in an SVG picture
 */
import { writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'

import { createCliRenderer, type ThemeMode } from '@opentui/core'

import { loadAnnotatedArchitecture } from '../../src/core.ts'
import { placeMap } from '../../src/sheet/drafts/lay.ts'
import { paintDepth } from './paint/paint.ts'
import { PALETTE } from './paint/palette.ts'
import { placeDepth } from './place/depth.ts'
import { routeDepth } from './route/route.ts'
import { svgOf } from './show/svg.ts'
import { mountCardMapViewer } from './show/viewer.ts'
import type { MapSource } from './types.ts'

const USAGE = 'usage: bun scripts/card-map/main.ts view [--theme dark|light] | stats | svg <depth> <file> [--theme dark|light]'
/** How long `view` waits for the terminal to report its theme, so a light terminal does not start dark. */
const THEME_WAIT_MS = 250

async function loadSource(): Promise<MapSource> {
  const model = await loadAnnotatedArchitecture(process.cwd())
  return { ...model, sheet: placeMap(model) }
}

function themeOption(value: string | undefined): ThemeMode | undefined {
  if (value === undefined || value === 'dark' || value === 'light') return value
  throw new Error(`--theme is dark or light, not ${value}`)
}

const containerIds = (source: MapSource): string[] => source.sheet.slabs.map(slab => slab.representationId)

/** The container a depth name opens: none for `root`, else the container with that id. */
function containerOf(source: MapSource, depth: string | undefined): string | undefined {
  const containers = containerIds(source)
  const known = depth === 'root' || (depth !== undefined && containers.includes(depth))
  if (!known) throw new Error(`A depth is root or one of: ${containers.join(', ')}`)
  return depth === 'root' ? undefined : depth
}

async function view(source: MapSource, theme: ThemeMode | undefined): Promise<void> {
  const renderer = await createCliRenderer({
    clearOnShutdown: true,
    consoleMode: 'disabled',
    exitOnCtrlC: false,
    screenMode: 'alternate-screen',
    useMouse: true,
  })
  if (theme === undefined) await renderer.waitForThemeMode(THEME_WAIT_MS)
  await mountCardMapViewer(renderer, source, theme).closed
}

/** One row of the stats table: a name, then numbers in columns. */
function tableRow(name: string, numbers: readonly (string | number)[]): string {
  const columns = numbers.map(number => String(number).padStart(10))
  return `${name.padEnd(22)}${columns.join('')}`
}

/** One row per depth: its size in cells and what the router made of its wires. */
function stats(source: MapSource): void {
  console.log(tableRow('depth', ['cells', 'cards', 'wires', 'no path', 'shared', 'crossings', 'labels', 'cut']))
  for (const container of [undefined, ...containerIds(source)]) {
    const depth = placeDepth(source, container)
    const routes = [...routeDepth(depth).values()]
    const labels = routes.flatMap(route => route.label ?? [])
    console.log(tableRow(container ?? 'root', [
      `${depth.width}x${depth.height}`,
      depth.cards.length,
      depth.wires.length,
      depth.wires.length - routes.length,
      routes.reduce((sum, route) => sum + route.shared, 0),
      routes.reduce((sum, route) => sum + route.crossings, 0),
      labels.length,
      labels.filter(label => !label.whole).length,
    ]))
  }
}

async function svg(source: MapSource, depthName: string | undefined, file: string | undefined, theme: ThemeMode): Promise<void> {
  if (file === undefined) throw new Error(USAGE)
  const depth = placeDepth(source, containerOf(source, depthName))
  const cells = paintDepth(depth, routeDepth(depth), undefined, PALETTE[theme])
  await writeFile(file, svgOf(cells, PALETTE[theme]))
  console.log(`${file}: ${depth.width}x${depth.height} cells`)
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { theme: { type: 'string' } } })
const [command, depthName, file] = positionals
const theme = themeOption(values.theme)

const commands: Record<string, (source: MapSource) => void | Promise<void>> = {
  view: source => view(source, theme),
  stats,
  svg: source => svg(source, depthName, file, theme ?? 'dark'),
}
const run = commands[command ?? '']
if (run === undefined) console.log(USAGE)
else await run(await loadSource())
