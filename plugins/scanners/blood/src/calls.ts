import type { ScanInvocation } from '@groma/scanner'
import type { Node } from 'web-tree-sitter'

function member(callee: Node): string | undefined {
  switch (callee.type) {
    case 'primary':
    case 'applied_head': return member(callee.firstNamedChild!)
    case 'path': return callee.lastNamedChild!.childForFieldName('name')!.text
    case 'implicit_variant': return callee.lastNamedChild!.text
    case 'member_expr':
    case 'applied_member_expr': return callee.childForFieldName('property')!.text
  }
}

function call(node: Node): boolean {
  return node.type === 'call_expr' || node.type === 'generic_call_expr'
}

function deferred(node: Node): boolean {
  if (node.type === 'closure' || node.type === 'quote_expr' || node.type === 'attribute') return true
  return node.type === 'block' && node.children.some(child => child.type === '=>')
}

/** Blood parses patterns such as .Some(value) with the same nodes as calls. */
function pattern(node: Node): Node | null {
  if (node.type === 'binary_expr' && node.children.some(child => child.type === 'is')) {
    return node.childForFieldName('right')
  }
  return node.childForFieldName('pattern')
}

export function callsIn(body: Node, source: string): ScanInvocation[] {
  const calls: ScanInvocation[] = []

  function record(node: Node, callee: Node): void {
    calls.push({ source, targets: [], unresolved: true, member: member(callee),
      line: node.startPosition.row + 1, position: node.startIndex })
  }

  function visit(node: Node): void {
    if (deferred(node)) return
    if (node.type === 'call_block_expr') {
      // f(args) { ... } wraps a complete call. A bare f { ... } supplies the call itself.
      const callee = node.childForFieldName('function')!
      if (!call(callee)) record(node, callee)
      visit(callee)
      return
    }
    if (call(node)) record(node, node.childForFieldName('function')!)
    const skip = pattern(node)
    for (const child of node.namedChildren) {
      if (child.id !== skip?.id) visit(child)
    }
  }

  visit(body)
  return calls
}
