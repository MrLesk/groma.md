import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cp, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { runtimeCertificates } from '../../../src/certificate-trust.ts'
import { buildJvmPackage, jdkTool } from '../jvm-package.ts'

const execute = promisify(execFile)
const pluginRoot = fileURLToPath(new URL('./', import.meta.url))
const maven = 'https://repo.maven.apache.org/maven2'
const kotlin = '2.5.0'
// Each Maven Central artifact with the SHA-256 of the reviewed jar; a download that differs fails the build.
// The compiler parses the scanned source; the other two are what it needs to start.
const libraries = [
  [`org/jetbrains/kotlin/kotlin-compiler-embeddable/${kotlin}/kotlin-compiler-embeddable-${kotlin}.jar`,
    '16f389272d6bfd2a02dde9b2f5b99048de8a55ffa03877accb45ec46fba15b81'],
  [`org/jetbrains/kotlin/kotlin-stdlib/${kotlin}/kotlin-stdlib-${kotlin}.jar`,
    '6163cdd7e635d01bf9f0329f9b4e7f67bb46454497c235e82d129fee470183a7'],
  ['org/jetbrains/kotlinx/kotlinx-coroutines-core-jvm/1.11.0/kotlinx-coroutines-core-jvm-1.11.0.jar',
    'd1d75aa01dffbb4d1c520e67e4c4e7f5f6174718e7cb4632412503f2f0e604fa'],
] as const
// Needed only while the compiler compiles the worker; never shipped.
const buildOnly = [
  [`org/jetbrains/kotlin/kotlin-reflect/${kotlin}/kotlin-reflect-${kotlin}.jar`,
    'ab765c9368e133d98b6de21f90c629248733b1a844147d0631321e4a79d8ca75'],
  ['org/jetbrains/annotations/26.1.0/annotations-26.1.0.jar',
    'ebc7aec252ed0c7d2d04c039d7f00e69f7b86b1f493c741d67b3ef31b986b054'],
] as const

async function download([artifact, hash]: readonly [string, string], directory: string): Promise<string> {
  const response = await fetch(`${maven}/${artifact}`, { tls: { ca: runtimeCertificates() }, decompress: false, headers: { 'Accept-Encoding': 'identity' } })
  if (!response.ok) throw new Error(`Could not download ${artifact}: ${response.status}`)
  const jar = Buffer.from(await response.arrayBuffer())
  if (createHash('sha256').update(jar).digest('hex') !== hash) throw new Error(`Unexpected checksum for ${artifact}`)
  const file = path.join(directory, path.posix.basename(artifact))
  await writeFile(file, jar)
  return file
}

/**
 * Maintainer-only compilation. The downloaded compiler compiles the worker that will parse with it, so the build needs
 * a JDK but no installed Kotlin compiler or Gradle. Writes `worker.jar` and the shipped jars under `lib/`.
 */
export async function buildWorker(dist: string): Promise<void> {
  const temporary = await mkdtemp(path.join(os.tmpdir(), 'groma-kotlin-build-'))
  try {
    const lib = path.join(dist, 'lib')
    await mkdir(lib, { recursive: true })
    const jars = await Promise.all([
      ...libraries.map(artifact => download(artifact, lib)),
      ...buildOnly.map(artifact => download(artifact, temporary)),
    ])
    const classpath = jars.join(path.delimiter)
    const sources = path.join(pluginRoot, 'worker/md/groma/scanner')
    const files = (await readdir(sources)).filter(file => file.endsWith('.kt')).sort()
    // The opt-ins acknowledge the compiler's parser-environment API, which has no stable replacement.
    await execute(jdkTool('java'), ['-cp', classpath, 'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler',
      '-no-stdlib', '-no-reflect', '-jvm-target', '21',
      '-opt-in=org.jetbrains.kotlin.CoreEnvironmentDeprecation',
      '-opt-in=org.jetbrains.kotlin.config.CompilerConfiguration.Internals',
      '-opt-in=org.jetbrains.kotlin.compiler.plugin.ExperimentalCompilerApi',
      '-cp', classpath, '-d', path.join(dist, 'worker.jar'), ...files.map(file => path.join(sources, file))],
    { maxBuffer: 8 * 1024 * 1024 })
  } finally { await rm(temporary, { recursive: true, force: true }) }
}

/** Consumers receive the parser, its jars and a Java runtime; the compilation above is used only by maintainers. */
export function buildPackage(destination: string): Promise<void> {
  // The parser loads desktop icons, logging and process management classes at startup.
  return buildJvmPackage(pluginRoot, destination, 'java.base,java.desktop,java.logging,java.management,jdk.unsupported', buildWorker)
}

if (import.meta.main) {
  const output = path.join(pluginRoot, 'dist/package')
  await buildPackage(output)
  await cp(path.join(output, 'dist'), path.join(pluginRoot, 'dist'), { recursive: true })
  console.log(output)
}
