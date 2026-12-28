import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { Language, Parser, type Node } from 'web-tree-sitter'
import runtime from 'web-tree-sitter/web-tree-sitter.wasm' with { type: 'file' }
import grammar from '../assets/tree-sitter-blood.wasm' with { type: 'file' }

let language: Promise<Language> | undefined

// Bun gives source imports absolute paths and bundled imports paths relative to the entry.
function asset(file: string) {
  return readFile(path.isAbsolute(file) ? file : new URL(file, import.meta.url))
}

export function bloodLanguage(): Promise<Language> {
  language ??= (async () => {
    await Parser.init({ wasmBinary: await asset(runtime) })
    return Language.load(await asset(grammar))
  })()
  return language
}

function syntaxError(file: string, node: Node): Error {
  const child = node.children.find(item => item.hasError || item.isMissing)
  if (child && !node.isError) return syntaxError(file, child)
  const { row, column } = node.startPosition
  return new Error(`${file}:${row + 1}:${column + 1}: Invalid or unsupported Blood syntax.`)
}

/** Inspect one selected file while its syntax tree is live. Only plain evidence leaves the callback. */
export async function readBlood<T>(root: string, file: string, inspect: (tree: Node) => T): Promise<T> {
  const text = await readFile(path.join(root, file), 'utf8')
  const loaded = await bloodLanguage()
  const parser = new Parser()
  try {
    parser.setLanguage(loaded)
    const tree = parser.parse(text)
    if (!tree) throw new Error(`Cannot parse ${file} as Blood.`)
    try {
      if (tree.rootNode.hasError) throw syntaxError(file, tree.rootNode)
      return inspect(tree.rootNode)
    } finally { tree.delete() }
  } finally { parser.delete() }
}
