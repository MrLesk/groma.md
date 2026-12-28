import type { SourceFile } from 'typescript/ast'

import type { TypeScriptChecker } from './native-checker.ts'
import { usedImportSpecifiers } from './source-usage.ts'

/**
 * Resolve used imports to selected source files by the compiler's path, without loading
 * unselected files or library declarations.
 */
export async function resolvedImports(
  source: SourceFile, checker: TypeScriptChecker, selectedFiles: ReadonlyMap<SourceFile['path'], string>,
): Promise<string[]> {
  // Resolve the import nodes themselves. A property key with the same text can point to another file.
  const specifiers = await usedImportSpecifiers(source, checker)
  const symbols = await checker.symbolsAt(specifiers)
  const imports = new Set<string>()
  // The handle already names its file. Resolving it would load the whole source from the compiler.
  for (const declaration of symbols.flatMap(symbol => symbol?.declarations ?? [])) {
    const file = selectedFiles.get(declaration.path)
    // A module augmentation can have a declaration in the importing file itself.
    if (file !== undefined && declaration.path !== source.path) imports.add(file)
  }
  return [...imports].sort()
}
