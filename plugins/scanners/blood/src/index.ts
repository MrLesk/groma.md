import path from 'node:path'
import { createScanObservation, type CodeFile, type ScanInvocation, type ScanOperation, type ScanRoot, type ScannerPlugin } from '@groma/scanner'
import type { Node } from 'web-tree-sitter'
import { callsIn } from './calls.ts'
import { declarations } from './declarations.ts'
import { bloodLanguage, readBlood } from './parser.ts'

function isSource(file: string): boolean {
  return file.endsWith('.blood') && !['package.blood', 'workspace.blood'].includes(path.posix.basename(file))
}

function packageName(tree: Node): string | undefined {
  const manifest = tree.namedChildren.find(child => child.type === 'manifest_item')
  const field = manifest?.namedChildren.find(child => child.childForFieldName('name')?.text === 'name')
  const value = field?.childForFieldName('value')?.firstNamedChild
  if (value?.type === 'string') return value.text.slice(1, -1)
}

async function sourceRoots(root: string, selected: readonly string[]) {
  const roots = new Map<string, ScanRoot>()
  roots.set('.', { id: '.', kind: 'repository', name: path.basename(root) })
  for (const file of selected) {
    if (path.posix.basename(file) !== 'package.blood') continue
    const id = path.posix.dirname(file)
    const name = await readBlood(root, file, packageName)
    roots.set(id, { id, file, kind: 'blood-package', name: name ?? path.basename(path.join(root, id)) })
  }
  return roots
}

function nearestRoot(file: string, roots: Map<string, ScanRoot>): string {
  let directory = path.posix.dirname(file)
  while (!roots.has(directory)) directory = path.posix.dirname(directory)
  return directory
}

function evidence(tree: Node, file: string) {
  if (tree.namedChildren.some(child => child.type === 'manifest_item')) return
  const { outline, bodies, programs } = declarations(tree)
  const symbols = outline.map(({ name, kind }, index) => ({ id: `${file}#${index}`, name, kind }))
  const operations: ScanOperation[] = []
  const invocations: ScanInvocation[] = []
  for (const { name, position, body } of bodies) {
    const id = `${file}:${position}`
    operations.push({ id, file, name, position })
    invocations.push(...callsIn(body, id))
  }
  const entryPoints = programs.map(name => ({ file, declaration: file, name, files: [file] }))
  return { file, symbols, operations, invocations, entryPoints }
}

export default {
  id: 'blood',
  listSourceFiles: async (_root, _settings, candidates) => candidates.filter(isSource),
  async checkReadiness(_root, _settings, files) {
    if (!files.some(isSource)) throw new Error('blood: No selected Blood source files were found.')
    await bloodLanguage()
  },
  async scan(root, _settings, files, context) {
    const selected = [...new Set(files)].sort()
    const sourceFiles = selected.filter(isSource)
    if (!sourceFiles.length) return undefined
    const roots = await sourceRoots(root, selected)
    const sources = []
    for (const file of sourceFiles) {
      context?.signal?.throwIfAborted()
      const source = await readBlood(root, file, tree => evidence(tree, file))
      if (source) sources.push(source)
    }
    if (!sources.length) return undefined
    return createScanObservation({
      scanner: { id: 'blood', technology: 'Blood', engine: 'tree-sitter-blood', engineVersion: '0.0.24+groma.1' },
      roots: [...roots.values()],
      files: sources.map(({ file, symbols }) => ({ file, roots: [nearestRoot(file, roots)], symbols })),
      entryPoints: sources.flatMap(source => source.entryPoints),
      operations: sources.flatMap(source => source.operations),
      invocations: sources.flatMap(source => source.invocations),
      diagnostics: [{ severity: 'info', code: 'BLOOD_SOURCE_SCOPE',
        message: 'Blood syntax only. Calls and service providers remain unresolved. Each public main entry covers only its own file.' }],
    })
  },
  async readCodeStructure(root, references): Promise<CodeFile[]> {
    const result = []
    for (const { file, symbols } of references) {
      if (!isSource(file)) continue
      const outline = await readBlood(root, file, tree => declarations(tree, symbols).outline)
      if (outline.length) result.push({ file, declarations: outline })
    }
    return result
  },
} satisfies ScannerPlugin
