import * as ast from 'typescript/ast'
import {
  SymbolFlags, TypeFlags, type Checker as NativeChecker, type NodeHandle, type Symbol as NativeSymbol, type Type,
} from 'typescript/async'

import type { Checker } from '../../http-checker.ts'
import type { RouterCompiler } from '../../http-routers.ts'
import type { Node } from '../../http-syntax.ts'
import type { UrlCompiler } from '../../http-values.ts'

/*
 * The native SDK uses different names for some of the classic compiler's syntax checks.
 * Adapt those here so the native scanner can use the shared HTTP and entry point readers.
 */

export const syntax: UrlCompiler & RouterCompiler = {
  ...ast,
  isTypeAssertionExpression: ast.isTypeAssertion,
  isParameter: ast.isParameterDeclaration,
  isFunctionLike: ast.isFunctionLikeDeclaration,
  isClassLike: ast.isClassLikeDeclaration,
  // A program scan never asks whether a file is a script.
  isExternalModule: () => true,
  forEachChild: (node, visit) => { native(node).forEachChild(child => { visit(child) }) },
}

function native(node: Node): ast.Node {
  return node as unknown as ast.Node
}

/**
 * A declaration in source. A declaration file states types, never a value the scanner follows, and
 * resolving a handle transfers its whole file from the compiler process: a standard library file is megabytes.
 */
export function sourceDeclaration(handle: NodeHandle | undefined): Promise<ast.Node | undefined> {
  return handle === undefined || /\.d\.[cm]?ts$/.test(handle.path) ? Promise.resolve(undefined) : handle.resolve()
}

async function primitive(type: Type): Promise<boolean> {
  if (type.flags & TypeFlags.Union) {
    const members = await (type as Type & { getTypes(): Promise<readonly Type[]> }).getTypes()
    return (await Promise.all(members.map(primitive))).every(Boolean)
  }
  const mask = TypeFlags.StringLike | TypeFlags.NumberLike | TypeFlags.BigIntLike | TypeFlags.BooleanLike
    | TypeFlags.EnumLike | TypeFlags.ESSymbolLike | TypeFlags.VoidLike | TypeFlags.Null
  return (type.flags & mask) !== 0
}

/**
 * A large program has hundreds of thousands of names, and both processes hold a request and its answer whole. One
 * request still carries many names: asked as separate questions through `inBatches`, they would take thousands of
 * round trips.
 */
const NAMES_PER_REQUEST = 32_768

export type TypeScriptChecker = ReturnType<typeof nativeChecker>

export function nativeChecker(checker: NativeChecker) {
  // Operations collect value references first. Keep the results, including missing symbols, without
  // allocating a promise per name. HTTP, imports and entry points reuse them through symbolsAt.
  const prepared = new Map<Node, NativeSymbol | undefined>()
  async function prepareSymbols(names: readonly ast.Node[]): Promise<void> {
    for (let offset = 0; offset < names.length; offset += NAMES_PER_REQUEST) {
      const slice = names.slice(offset, offset + NAMES_PER_REQUEST)
      const symbols = await checker.getSymbolAtLocation(slice)
      for (let index = 0; index < slice.length; index++) prepared.set(slice[index]!, symbols[index])
    }
  }

  // Other readers run concurrently and can ask for the same name before its answer arrives.
  const requested = new Map<Node, Promise<NativeSymbol | undefined>>()
  function symbolsAt(nodes: readonly Node[]): Promise<(NativeSymbol | undefined)[]> {
    const missing = [...new Set(nodes)].filter(node => !prepared.has(node) && !requested.has(node))
    if (missing.length > 0) {
      const batch = checker.getSymbolAtLocation(missing.map(native))
      missing.forEach((node, index) => {
        requested.set(node, batch.then(symbols => symbols[index]))
      })
    }
    return Promise.all(nodes.map(node => requested.get(node) ?? prepared.get(node)))
  }

  function once<Key, T>(answers: Map<Key, Promise<T>>, key: Key, answer: () => Promise<T>): Promise<T> {
    let found = answers.get(key)
    if (found === undefined) {
      found = answer()
      answers.set(key, found)
    }
    return found
  }

  const symbol = (handle: object) => handle as NativeSymbol
  const aliases = new Map<number, Promise<NativeSymbol>>()
  const declarations = new Map<number, Promise<ast.Node | undefined>>()
  const shorthands = new Map<Node, Promise<NativeSymbol | undefined>>()
  const shared = {
    symbolsAt,
    shorthandValue: property => once(shorthands, property, () => checker.getShorthandAssignmentValueSymbol(native(property))),
    aliased: handle => {
      const target = symbol(handle)
      if (!(target.flags & SymbolFlags.Alias)) return Promise.resolve(target)
      return once(aliases, target.id, () => checker.getAliasedSymbol(target))
    },
    module: handle => (symbol(handle).flags & SymbolFlags.ValueModule) !== 0,
    declaration: handle => once(declarations, symbol(handle).id, () =>
      sourceDeclaration(symbol(handle).valueDeclaration ?? symbol(handle).declarations[0])),
    declarationCount: handle => symbol(handle).declarations.length,
    exportsOf: async handle => [...await checker.getExportsOfModule(symbol(handle))],
    primitiveAt: async node => primitive(await checker.getTypeAtLocation(native(node))),
    same: (left, right) => symbol(left).id === symbol(right).id,
  } satisfies Checker
  return {
    ...shared,
    prepareSymbols,
    preparedSymbol: (node: ast.Node) => prepared.get(node),
    exportTarget: (node: ast.ExportSpecifier) => checker.getExportSpecifierLocalTargetSymbol(node),
  }
}
