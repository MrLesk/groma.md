import { X509Certificate } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

export const fixtures = path.resolve(import.meta.dir, '../test/fixtures/certificate-trust')

export function fixtureCertificate(certificate: string): Buffer {
  const pem = readFileSync(path.join(fixtures, certificate)), leaf = new X509Certificate(pem)
  const now = Date.now()
  if (!(Date.parse(leaf.validFrom) <= now && now < Date.parse(leaf.validTo))) throw new Error(`TLS fixture ${certificate} is not currently valid.`)
  return pem
}

/** TLS settings for a local `Bun.serve` registry at https://localhost. */
export function fixtureTls() {
  return { key: Bun.file(path.join(fixtures, 'registry-server-key.pem')), cert: fixtureCertificate('registry-server.pem') }
}

export async function directories() {
  const root = await mkdtemp(path.join(tmpdir(), 'groma-ca-test-'))
  const home = path.join(root, 'home'), project = path.join(root, 'project')
  await Promise.all([home, project].map(directory => mkdir(directory)))
  return { home, project, environment: { HOME: home, USERPROFILE: home }, close: () => rm(root, { recursive: true, force: true }) }
}
