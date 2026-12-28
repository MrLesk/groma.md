import type { CodeDeclaration, CodeSymbol, CodeType, CodeVisibility } from '@groma/scanner'
import type { Node } from 'web-tree-sitter'

const types = new Set(['struct_item', 'enum_item', 'trait_item', 'service_item', 'layer_item'])

interface Item {
  node: Node
  namespace: string
  name: string
  line: number
}

interface FunctionBody {
  name: string
  position: number
  body: Node
}

function declaredName(node: Node): string {
  return node.childrenForFieldName('name').map(part => part.text).join('')
}

function implementationName(node: Node): string {
  const target = node.childForFieldName('type')!
  if (target.type !== 'type_path') return target.text
  return target.namedChildren.filter(child => child.type === 'type_segment')
    .map(segment => segment.firstNamedChild!.text).join('.')
}

function items(root: Node): Item[] {
  let namespace = ''
  const result: Item[] = []
  for (const node of root.namedChildren) {
    if (node.type === 'namespace_item') {
      namespace = node.namedChildren.filter(part => !part.isExtra).map(part => part.text).join('.')
    } else if (node.type === 'impl_item') {
      result.push({ node, namespace, name: implementationName(node), line: node.startPosition.row + 1 })
    } else if (node.type === 'fn_item' || types.has(node.type)) {
      if (node.childForFieldName('bundle')) continue
      const name = declaredName(node)
      const line = node.childrenForFieldName('name').at(-1)!.startPosition.row + 1
      result.push({ node, namespace, name, line })
    }
  }
  return result
}

function visibility(node: Node, member = false): CodeVisibility {
  const access = node.namedChildren.find(child => child.type === 'visibility')
  if (access?.text !== 'priv') return 'public'
  return member ? 'private' : 'internal'
}

function isProgram(node: Node, symbol: CodeSymbol): boolean {
  if (symbol.name !== 'main' || symbol.visibility !== 'public') return false
  if (node.namedChildren.some(child => child.type === 'type_parameters')) return false
  const parameters = node.childForFieldName('parameters')!
  if (parameters.namedChildren.some(child => child.type === 'parameter')) return false
  const result = node.childForFieldName('return')
  return !result || result.text === 'u8' || result.text === '()'
}

/** A dotted function or impl can precede its type. Keep the type's own line and access. */
function declaredTypes(all: Item[], entries: readonly string[]) {
  const owners = new Map<string, CodeType>()
  for (const { node, namespace, name, line } of all) {
    if (!types.has(node.type)) continue
    owners.set(`${namespace}:${name}`, {
      kind: 'type', name, line, visibility: visibility(node), entry: entries.includes(name), members: [],
    })
  }

  return owners
}

export function declarations(root: Node, entries: readonly string[] = []) {
  const all = items(root)
  const owners = declaredTypes(all, entries)
  const outline: CodeDeclaration[] = []
  const bodies: FunctionBody[] = []
  const programs: string[] = []

  function owner(item: Item, name: string): CodeType {
    const key = `${item.namespace}:${name}`
    const declared = owners.get(key)
    if (declared) return declared
    // Declared types enter the outline at their own line. Only a type from another file needs a row here.
    const type: CodeType = { kind: 'type', name, line: item.line, visibility: 'public',
      entry: entries.includes(name), members: [] }
    owners.set(key, type)
    outline.push(type)
    return type
  }

  function addFunction(item: Item, type?: CodeType, external = false): void {
    const { node, namespace, line } = item
    const name = type ? item.name.slice(item.name.lastIndexOf('.') + 1) : item.name
    const qualified = type ? `${type.name}.${name}` : name
    const symbol = { name, line, visibility: visibility(node, !!type), entry: entries.includes(qualified) }
    if (type) type.members.push(symbol)
    else outline.push({ kind: 'function', ...symbol })
    const body = node.childForFieldName('body')
    if (!body || external || body.type === 'attribute') return
    bodies.push({ name: qualified, position: node.startIndex, body })
    if (!type && isProgram(node, symbol)) programs.push(namespace ? `${namespace}.main` : 'main')
  }

  for (const item of all) {
    const { node, namespace, name } = item
    if (node.type === 'fn_item') {
      const prefix = name.substring(0, name.lastIndexOf('.'))
      // Blood binds an uppercase companion to the local namespace even in a sibling file.
      const companion = /^[A-Z]/.test(prefix) || owners.has(`${namespace}:${prefix}`)
      addFunction(item, companion ? owner(item, prefix) : undefined)
      continue
    }
    const type = owner(item, name)
    if (node.type !== 'impl_item') outline.push(type)
    const external = node.children.some(child => child.type === 'extern')
    for (const child of node.namedChildren) {
      if (child.type !== 'fn_item') continue
      const line = child.childForFieldName('name')!.startPosition.row + 1
      addFunction({ node: child, namespace, name: declaredName(child), line }, type, external)
    }
  }
  return { outline, bodies, programs }
}
