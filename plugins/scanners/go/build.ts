import { access, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { run } from './src/adapter.ts'

const pluginRoot = fileURLToPath(new URL('./', import.meta.url))
const executable = `worker${process.platform === 'win32' ? '.exe' : ''}`

export async function buildWorker(destination: string, go = 'go'): Promise<void> {
  await mkdir(path.dirname(destination), { recursive: true })
  await run(go, ['build', '-mod=readonly', '-trimpath', '-ldflags=-buildid=', '-o', destination, '.'],
    path.join(pluginRoot, 'worker'), { env: { ...process.env, GOTOOLCHAIN: 'local', CGO_ENABLED: '0' } })
}

/** Build for the maintainer's host. Consumers receive compiled code and need no install scripts. */
export async function buildPackage(destination: string, go = 'go'): Promise<void> {
  await mkdir(destination, { recursive: true })
  await buildWorker(path.join(destination, 'dist', `${process.platform}-${process.arch}`, executable), go)
  const built = await Bun.build({ entrypoints: [path.join(pluginRoot, 'src/index.ts')],
    outdir: path.join(destination, 'src'), target: 'bun', format: 'esm', naming: 'index.js' })
  if (!built.success) throw new Error(built.logs.join('\n'))
  const manifest = JSON.parse(await readFile(path.join(pluginRoot, 'package.json'), 'utf8'))
  await writeFile(path.join(destination, 'package.json'), `${JSON.stringify({
    name: manifest.name, version: manifest.version, description: manifest.description, private: manifest.private, type: 'module', license: 'MIT',
    os: [process.platform], cpu: [process.arch],
    groma: { scanner: { ...manifest.groma.scanner, entry: './src/index.js' } },
  }, null, 2)}\n`)
  await cp(path.join(pluginRoot, '../../../LICENSE'), path.join(destination, 'LICENSE'))
  const goRoot = (await run(go, ['env', 'GOROOT'], pluginRoot)).trim()
  const license = path.join(goRoot, 'LICENSE')
  const licensePath = await access(license).then(() => license, () => path.join(goRoot, '../LICENSE'))
  await cp(licensePath, path.join(destination, 'GO-LICENSE'))
  for (const name of ['tools', 'sync', 'mod']) {
    const args = ['list', '-mod=readonly', '-m', '-f', '{{.Dir}}', `golang.org/x/${name}`]
    const directory = await run(go, args, path.join(pluginRoot, 'worker'))
    await cp(path.join(directory.trim(), 'LICENSE'), path.join(destination, `GO-${name.toUpperCase()}-LICENSE`))
  }
}

if (import.meta.main) {
  const destination = path.join(pluginRoot, 'dist/package')
  await rm(destination, { recursive: true, force: true })
  await buildPackage(destination)
  await mkdir(path.join(pluginRoot, 'dist', `${process.platform}-${process.arch}`), { recursive: true })
  await cp(path.join(destination, 'dist', `${process.platform}-${process.arch}`, executable), path.join(pluginRoot, 'dist', `${process.platform}-${process.arch}`, executable))
  console.log(destination)
}
