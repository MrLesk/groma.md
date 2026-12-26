import { expect, test } from 'bun:test'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ScannerPlugin } from '@groma/scanner'
import { buildPackage } from '../plugins/scanners/blood/build.ts'
import { scannerFiles } from '../src/scanner/modules/selection.ts'

const fixture = path.resolve(import.meta.dir, '../test/fixtures/blood-source')

test.concurrent('packaged Blood scanner keeps package membership, declarations and call owners separate', async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), 'groma-blood-'))
  try {
    const artifact = path.join(temporary, 'scanner')
    await buildPackage(artifact)
    const manifest = JSON.parse(await readFile(path.join(artifact, 'package.json'), 'utf8'))
    const entry = path.join(artifact, manifest.groma.scanner.entry)
    const scanner = (await import(pathToFileURL(entry).href)).default as ScannerPlugin
    const root = path.join(temporary, 'project')
    await cp(fixture, root, { recursive: true })
    await writeFile(path.join(root, 'helper.blood'), 'priv fn main() {}')
    await writeFile(path.join(root, 'change.blood'), 'Migration { rules: [] }')
    await writeFile(path.join(root, 'broken_tests.blood'), 'pub fn broken(')
    expect(await Bun.spawn(['git', 'init', '--quiet', root]).exited).toBe(0)
    const files = await scannerFiles(root, manifest.groma.scanner)
    const main = 'app/src/main.blood'
    const order = 'app/src/order.blood'
    expect((await scanner.listSourceFiles!(root, {}, files)).sort()).toEqual([main, order, 'change.blood', 'helper.blood'])
    const scan = (await scanner.scan(root, {}, files))!
    expect(await scanner.scan(root, {}, [...files].reverse())).toEqual(scan)
    expect(scan.roots).toContainEqual({ id: 'app', kind: 'blood-package', file: 'app/package.blood', name: 'cart' })
    expect(scan.files.map(file => [file.file, file.roots])).toEqual([
      [main, ['app']], [order, ['app']], ['helper.blood', ['.']],
    ])
    expect(scan.entryPoints).toEqual([{ name: 'shop.main', declaration: main, file: main, files: [main] }])

    const operations = scan.operations!.filter(operation => operation.file !== 'helper.blood')
    expect(operations.map(operation => operation.name)).toEqual([
      'main', 'Order.total', 'Order.cost', 'Store.Live.fetch',
    ])
    const calls = (name: string) => {
      const owner = operations.find(operation => operation.name === name)!
      return scan.invocations!.filter(call => call.source === owner.id)
    }
    // A pattern, SQL text and deferred callbacks must not add calls to main.
    expect(calls('main').map(call => call.member)).toEqual([
      'fetch', 'head', 'credit', 'debit', 'log', 'log', 'request', 'build', 'map', 'on_done',
    ])
    expect(calls('Order.cost').map(call => call.member)).toEqual(['total'])
    expect(calls('Store.Live.fetch').map(call => call.member)).toEqual(['read_price'])
    expect(scan.invocations!.every(call => call.unresolved && call.targets.length === 0)).toBeTrue()
    const source = await readFile(path.join(root, main), 'utf8')
    expect(operations[0]!.position).toBe(source.indexOf('pub fn main'))
    expect(calls('main')[0]).toMatchObject({ line: 5, position: source.indexOf('Store.fetch') })

    const outline = await scanner.readCodeStructure!(root, [{ file: order, symbols: ['Order', 'Order.cost'] }])
    const declarations = outline[0]!.declarations
    expect(declarations.map(item => item.name)).toEqual(['Order', 'Price', 'Store', 'Store.Live'])
    expect(declarations[0]).toMatchObject({ kind: 'type', line: 6, entry: true, members: [
      { name: 'total', line: 3, visibility: 'private', entry: false },
      { name: 'cost', line: 10, visibility: 'public', entry: true },
    ] })
    expect(declarations[1]).toMatchObject({ members: [{ name: 'cost', entry: false }] })
    expect(declarations[3]!.visibility).toBe('internal')
    await expect(scanner.scan(root, {}, [...files, 'broken_tests.blood'])).rejects.toThrow(/broken_tests\.blood:1:\d+/)
  } finally { await rm(temporary, { recursive: true, force: true }) }
})
