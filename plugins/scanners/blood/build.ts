import { cp, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = import.meta.dir

/** Bun copies both WebAssembly imports beside the bundled plugin. */
export async function buildPackage(destination: string): Promise<void> {
  const built = await Bun.build({
    entrypoints: [path.join(root, 'src/index.ts')], outdir: path.join(destination, 'dist'),
    target: 'bun', format: 'esm', naming: 'index.js',
  })
  if (!built.success) throw new AggregateError(built.logs, 'Blood scanner build failed')
  const { dependencies: _, ...manifest } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
  manifest.groma.scanner.entry = './dist/index.js'
  await writeFile(path.join(destination, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  await cp(path.join(root, '../../../LICENSE'), path.join(destination, 'LICENSE'))
  await cp(path.join(root, 'THIRD-PARTY-NOTICES.txt'), path.join(destination, 'THIRD-PARTY-NOTICES.txt'))
  await cp(new URL('./LICENSE', import.meta.resolve('web-tree-sitter')), path.join(destination, 'tree-sitter.LICENSE'))
  const docs = path.join(root, '../../../docs/scanners/blood')
  await cp(path.join(docs, 'index.md'), path.join(destination, 'README.md'))
  await cp(path.join(docs, 'validation.md'), path.join(destination, 'validation.md'))
}

if (import.meta.main) {
  const destination = path.resolve(process.argv[2] ?? path.join(root, 'dist/package'))
  await buildPackage(destination)
  console.log(destination)
}
