import type { Node } from 'web-tree-sitter'
import { body, callName, lineOf, operator, positional } from './syntax.ts'

/*
 * Compared-operation tokens: what core compares to find copied logic. One named function supplies
 * the tokens of all its clauses, written as they are except that each local variable becomes a
 * numbered slot, so renaming a variable does not hide a copy. Core owns the comparison itself.
 */

/** The variables visible at one place: those of a function clause, or of a `fn`, `case` or other `->` clause inside it. */
interface Scope {
  slots: Map<string, string>
  enclosing?: Scope
}

/** The tokens of one function while its clauses are read. */
interface Reading {
  tokens: string[]
  /** How many variables have a slot so far. */
  variables: number
}

function slotOf(name: string, scope: Scope | undefined): string | undefined {
  return scope && (scope.slots.get(name) ?? slotOf(name, scope.enclosing))
}

/** The operator of a unary expression, such as `&`, `^` or `@`. */
const prefix = (node: Node | null) => node?.type === 'unary_operator' ? node.childForFieldName('operator')?.text : undefined

const isField = (node: Node, parent: Node, field: string) => parent.childForFieldName(field)?.id === node.id

/**
 * Whether an identifier is a local variable. The other identifiers name something and keep their
 * text: a called function, the member after a dot, a module attribute, the function of `&name/arity`,
 * and the compile-time values written `__MODULE__`, `__ENV__` and alike.
 */
function isVariable(node: Node): boolean {
  const parent = node.parent
  if (node.type !== 'identifier' || !parent || /^__\w+__$/.test(node.text)) return false
  if (parent.type === 'call') return !isField(node, parent, 'target')
  if (parent.type === 'dot') return !isField(node, parent, 'right')
  if (operator(parent) === '/' && prefix(parent.parent) === '&') return !isField(node, parent, 'left')
  return prefix(parent) !== '@'
}

/** Quoted text is one literal value when it is written without interpolation. */
const quoted = new Set(['string', 'charlist', 'sigil', 'quoted_atom', 'quoted_keyword'])

const isLiteral = (node: Node) => quoted.has(node.type) && node.descendantsOfType('interpolation').length === 0

/** `cond` writes conditions, not patterns, before its arrows. */
function declaresVariables(clause: Node): boolean {
  const form = clause.parent?.parent
  return !form || callName(form) !== 'cond'
}

/** In a pattern a name is a new variable of its clause, whatever an enclosing clause calls the same. */
function variable(name: string, scope: Scope, pattern: boolean, reading: Reading): string {
  const known = pattern ? scope.slots.get(name) : slotOf(name, scope)
  if (known) return known
  const slot = `$${reading.variables++}`
  scope.slots.set(name, slot)
  return slot
}

function visit(node: Node, scope: Scope, pattern: boolean, reading: Reading): void {
  if (node.type === 'comment') return
  if (node.type === 'stab_clause') {
    arrowClause(node, scope, reading)
  } else if (node.childCount === 0 || isLiteral(node)) {
    reading.tokens.push(isVariable(node) ? variable(node.text, scope, pattern, reading) : node.text.trim())
  } else {
    // `^name` in a pattern reads an existing variable instead of declaring one.
    const declares = pattern && prefix(node) !== '^'
    for (const child of node.children) if (child) visit(child, scope, declares, reading)
  }
}

/** A guard reads the variables the patterns before it declare. */
function guard(condition: Node | null, scope: Scope, reading: Reading): void {
  if (!condition) return
  reading.tokens.push('when')
  visit(condition, scope, false, reading)
}

/** `patterns when guard` in its two parts; the guard is absent when none is written. */
function guarded(head: Node | null | undefined): { patterns: Node | null | undefined; condition: Node | null } {
  if (!head || operator(head) !== 'when') return { patterns: head, condition: null }
  return { patterns: head.childForFieldName('left'), condition: head.childForFieldName('right') }
}

/** One `patterns -> body` clause of `fn`, `case`, `with`, `receive`, `try` or `cond`, with variables of its own. */
function arrowClause(clause: Node, enclosing: Scope, reading: Reading): void {
  const scope = { slots: new Map<string, string>(), enclosing }
  const { patterns, condition } = guarded(clause.childForFieldName('left'))
  if (patterns) visit(patterns, scope, declaresVariables(clause), reading)
  guard(condition, scope, reading)
  reading.tokens.push('->')
  const result = clause.childForFieldName('right')
  if (result) visit(result, scope, false, reading)
}

/** One clause of a function: `def`, its parameter patterns, its guard and its body. */
function functionClause(clause: Node, statements: readonly Node[], reading: Reading): void {
  const scope = { slots: new Map<string, string>() }
  const { patterns: named, condition } = guarded(positional(clause)[0])
  reading.tokens.push('def')
  // Each parameter is a pattern; the function's name and the parentheses around the parameters say nothing.
  const parameters = named?.namedChildren.find(child => child.type === 'arguments')
  for (const parameter of parameters?.children ?? []) {
    if (parameter && parameter.type !== '(' && parameter.type !== ')') visit(parameter, scope, true, reading)
  }
  guard(condition, scope, reading)
  for (const statement of statements) visit(statement, scope, false, reading)
}

/**
 * The declaration line range and tokens of one function, or nothing when no clause has a body, as
 * for `defdelegate`. The function's name is left out, because a copy usually has another name.
 */
export function comparedFunction(clauses: readonly Node[]): { startLine?: number; endLine?: number; tokens?: string[] } {
  const reading: Reading = { tokens: [], variables: 0 }
  for (const clause of clauses) {
    const statements = body(clause)
    if (statements) functionClause(clause, statements, reading)
  }
  if (reading.tokens.length === 0) return {}
  return { startLine: lineOf(clauses[0]!), endLine: clauses.at(-1)!.endPosition.row + 1, tokens: reading.tokens }
}
