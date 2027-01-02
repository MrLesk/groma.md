import { readFile } from 'node:fs/promises'
import { text } from 'node:stream/consumers'

import type { Command } from 'commander'

import { writes } from './authoring.ts'
import type { AddInput, EditArchitectureInput, RemoveInput } from './authoring.ts'
import { COLOR_NAMES } from './colors.ts'
import { ICON_KINDS } from './icons.ts'
import type { StructuralResult } from './curate.ts'
import { NotFoundByScan } from './drafts/take-code.ts'
import { resolveWriteCommandRoot } from './project-cli.ts'
import { scanRepository } from './scanner.ts'

/** The --steps help of add flow and edit <flow>: an endpoint links an element's document or its ID. */
const STEPS_HELP = 'flow Steps table: From | To | Action; link each endpoint to its document or element ID, such as [Entry](entry)'

function printWriteResult(result: string | StructuralResult): void {
  console.log('ok')
  console.log(typeof result === 'string' ? result : result.id)
  if (typeof result === 'string') return
  for (const kind of ['created', 'changed', 'removed'] as const) {
    for (const filename of result[kind]) console.log(`${kind}: ${filename}`)
  }
  for (const id of result.affectedIds) console.log(`affected: ${id}`)
  for (const replacement of result.replacements) {
    console.log(`replaced: ${replacement.oldId} -> ${replacement.newId}`)
  }
}

/** `<verb> relation <a> <b>` names a relationship; every other id stands alone. */
function addressed(id: string, ids: string[]): RemoveInput {
  if (id === 'relation') {
    const [source, target] = ids
    if (source === undefined || target === undefined || ids.length > 2) {
      throw new Error('relation takes a source endpoint and a target endpoint')
    }
    return { id: source, relation: target }
  }
  if (ids.length > 0) throw new Error(`${id} takes no further id`)
  return { id }
}

/** Edit takes two endpoints after `relation`, or one or more element ids. */
function editAddress(id: string, ids: string[]): EditArchitectureInput {
  if (id === 'relation' || ids.length === 0) return addressed(id, ids)
  return { id, alsoIds: ids }
}

/** `add relation <a> <b>` and `add group <name> <ids...>` carry ids after the name; nothing else does. */
function addedIds(thing: string, ids: string[]): Pick<AddInput, 'relation' | 'members'> {
  if (thing === 'relation') {
    if (ids.length !== 1) throw new Error('add relation takes a source endpoint and a target endpoint')
    return { relation: ids[0] }
  }
  if (thing === 'group') return { members: ids }
  if (ids.length > 0) throw new Error('add takes one name; quote a name with spaces')
  return {}
}

/** The icon names for the end of `groma edit --help`, one line per kind, under the rule for picking one. */
function iconNamesHelp(): string {
  const kinds = Object.entries(ICON_KINDS)
  const width = Math.max(...kinds.map(([kind]) => kind.length))
  return ['Icon names. Pick the area a part is about, not what it does to it:', ...kinds.map(([kind, names]) => `  ${kind.padEnd(width)}  ${names.join(', ')}`)].join('\n')
}

/** The whole page that `groma draft` stores: from a file, or piped in. */
async function draftPage(filename: string | undefined): Promise<string> {
  const example = 'groma agent-instructions draft shows one'
  if (filename !== undefined) {
    return readFile(filename, 'utf8').catch(() => { throw new Error(`cannot read "${filename}"; groma draft takes a file with the whole page, and ${example}`) })
  }
  if (process.stdin.isTTY) throw new Error(`name the file with the page or pipe the page in; ${example}`)
  return text(process.stdin)
}

/** The commands that change architecture Markdown: draft, accept, add, remove, and edit. */
export function registerWriteCommands(program: Command): void {
  program
    .command('draft')
    .description('Store the page of a draft, or approve a stored draft')
    .argument('[page]', 'Markdown file with the whole page; without it, the page is read from standard input')
    .option('--approve <draft-id>', 'record that a person approved this draft as it is stored')
    .addHelpText('after', '\nHow a page is written: groma agent-instructions draft')
    .action(async (page: string | undefined, options) => {
      try {
        const root = await resolveWriteCommandRoot(process.cwd(), program.opts().in, { allowsSuperprojectHub: true })
        if (options.approve === undefined) {
          printWriteResult(await writes.draft(root, await draftPage(page)))
          return
        }
        const result = await writes.approve(root, { id: options.approve })
        printWriteResult(result)
        console.error(`Approved the plan “${result.title}” (${result.id}). Approval does not link code.`)
        console.error('To link a planned part to a file, run groma accept <part-id> <file>.')
      } catch (error) {
        console.error(error instanceof Error ? error.message : String(error))
        process.exitCode = 1
      }
    })

  program
    .command('accept')
    .description('Confirm that a drafted part is built, with the code or the parts that the scan found for it')
    .argument('<id>', 'drafted part')
    .argument('[found...]', 'source files, or ids of found parts, that are this part')
    .action(async (id: string, found: string[]) => {
      try {
        const root = await resolveWriteCommandRoot(process.cwd(), program.opts().in)
        printWriteResult(await writes.accept(root, { id, found }).catch(async error => {
          if (!(error instanceof NotFoundByScan)) throw error
          await scanRepository(root)
          return writes.accept(root, { id, found })
        }))
      } catch (error) {
        console.error(error instanceof Error ? error.message : String(error))
        process.exitCode = 1
      }
    })

  program
    .command('add')
    .description('Declare an actor, external system, virtual component, flow, relation, or group')
    .argument('<thing>', 'actor, external, component, flow, relation, or group')
    .argument('<name>', 'name, or the source file or concept ID of a relation')
    .argument('[ids...]', 'target file or concept ID of a relation, or the component IDs a group lists')
    .option('--overview <markdown>', 'full Markdown explanation')
    .option('--parent <container-id>', 'internal container for a virtual component')
    .option('--steps <markdown>', STEPS_HELP)
    .option('--description <text>', 'optional short summary, or how the source uses the target')
    .option('--technology <text>', 'technology of an external system or virtual component, or the mechanism of a relation')
    .option('--project <path>', 'relative folder path to another Groma project for an external system')
    .addHelpText('after', '\nAgent guides: groma agent-instructions')
    .action(async (thing: string, name: string, ids: string[], options) => {
      try {
        const root = await resolveWriteCommandRoot(process.cwd(), program.opts().in, {
          allowsSuperprojectHub: thing === 'relation' || thing === 'flow',
        })
        const id = await writes.add(root, {
          thing,
          name,
          ...addedIds(thing, ids),
          parent: options.parent,
          overview: options.overview,
          steps: options.steps,
          description: options.description,
          technology: options.technology,
          project: options.project,
        })
        printWriteResult(id)
      } catch (error) {
        console.error(error instanceof Error ? error.message : String(error))
        process.exitCode = 1
      }
    })

  program
    .command('remove')
    .description('Remove an actor, external, virtual component, empty system/container, draft, relation, or group')
    .argument('<id>', 'element id, draft id, flow id, group id, or relation')
    .argument('[ids...]', 'with relation: the source and target endpoints')
    .action(async (id: string, ids: string[]) => {
      try {
        const root = await resolveWriteCommandRoot(process.cwd(), program.opts().in, {
          allowsSuperprojectHub: id === 'relation',
          targetId: id,
        })
        const removed = await writes.remove(root, addressed(id, ids))
        printWriteResult(removed)
      } catch (error) {
        console.error(error instanceof Error ? error.message : String(error))
        process.exitCode = 1
      }
    })

  program
    .command('edit')
    .description('Update authored meaning')
    .argument('<id>', 'element id, flow id, group id, project, or relation')
    .argument('[ids...]', 'more elements taking the same tag changes, color and icon, or the two endpoints of a relation')
    .option('--title <text>', 'new title; the id stays')
    .option('--overview <markdown>', 'full Markdown explanation')
    .option('--steps <markdown>', STEPS_HELP)
    .option('--description <text>', 'optional short summary (empty removes it), or how a relation works')
    .option('--technology <text>', 'technology of an element (empty removes it) or of a relation')
    .option('--project <path>', 'relative folder path to another Groma project on an external system (empty removes it)')
    .option('--add-tags <tags>', 'comma-separated OKF tags to add to a group, a flow or one or more elements')
    .option('--remove-tags <tags>', 'comma-separated OKF tags to remove from a group, a flow or one or more elements')
    .option('--color <name>', `map color for a group or one or more elements, one of ${COLOR_NAMES.join(', ')} (empty removes it)`)
    .option('--icon <name>', 'map icon for a group or one or more elements, one of the icon names below (empty removes it)')
    .option('--group <group-id>', 'put this component in a group of its container; it leaves the group it was in')
    .option('--ungroup', 'take this component out of its group')
    .option('--parent <id>', 'move an empty scanned component to this container, or a container to this system')
    .option('--combine <ids...>', 'combine empty sibling systems, containers or components into this one; their containers, components or files move to it')
    .option('--detach <files...>', 'detach these source files from the component')
    .option('--id <new-id>', 'rename this element; its document and the documents under it move with it')
    .option('--new-source <endpoint>', 'repoint the source file or concept ID of a relation')
    .option('--new-target <endpoint>', 'repoint the target file or concept ID of a relation')
    .addHelpText('after', `\n${iconNamesHelp()}\n\nAgent guides: groma agent-instructions`)
    .action(async (id: string, ids: string[], options) => {
      try {
        const root = await resolveWriteCommandRoot(process.cwd(), program.opts().in, {
          allowsSuperprojectHub: id === 'relation',
          targetId: id,
        })
        const edited = await writes.edit(root, {
          ...editAddress(id, ids),
          title: options.title,
          overview: options.overview,
          steps: options.steps,
          description: options.description,
          technology: options.technology,
          project: options.project,
          addTags: options.addTags,
          removeTags: options.removeTags,
          color: options.color,
          icon: options.icon,
          group: options.group,
          ungroup: options.ungroup,
          parent: options.parent,
          combine: options.combine,
          detach: options.detach,
          newId: options.id,
          newSource: options.newSource,
          newTarget: options.newTarget,
        })
        printWriteResult(edited)
      } catch (error) {
        console.error(error instanceof Error ? error.message : String(error))
        process.exitCode = 1
      }
    })
}
