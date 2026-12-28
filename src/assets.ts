import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { GromaFileSystem } from './groma-filesystem.ts'

export const MAX_ASSET_BYTES = 10 * 1024 * 1024

const MIME_BY_EXTENSION: Readonly<Record<string, string>> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.pdf': 'application/pdf',
}

const EXTENSION_BY_MIME: Readonly<Record<string, string>> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'image/avif': '.avif',
  'application/pdf': '.pdf',
}

const SVG_CSP = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox"

export interface SavedAsset {
  filename: string
  relativePath: string
  mimeType: string
  size: number
  isImage: boolean
  markdown: string
}

export interface ExportedAssetFile {
  filename: string
  bytes: Uint8Array
}

function cleanStem(raw: string): string {
  const normalized = raw
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/\.+/g, '.')
  return normalized === '' || normalized === '.' ? 'asset' : normalized.slice(0, 80)
}

function resolveExtension(filename: string, mimeType?: string): { stem: string; ext: string; mime: string } {
  const base = path.posix.basename(filename.replaceAll('\\', '/'))
  const rawExt = path.posix.extname(base).toLowerCase()
  const normalizedMime = mimeType?.split(';', 1)[0]?.trim().toLowerCase() ?? ''
  const ext = MIME_BY_EXTENSION[rawExt] !== undefined
    ? rawExt
    : (EXTENSION_BY_MIME[normalizedMime] ?? '')
  const mime = MIME_BY_EXTENSION[ext]
  if (mime === undefined) {
    throw new Error('Unsupported asset type. Allowed formats: PNG, JPG, GIF, WebP, SVG, AVIF, and PDF.')
  }
  const rawStem = rawExt !== '' && base.toLowerCase().endsWith(rawExt)
    ? base.slice(0, base.length - rawExt.length)
    : base
  return { stem: cleanStem(rawStem), ext, mime }
}

function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left.byteLength !== right.byteLength) return false
  for (let index = 0; index < left.byteLength; index += 1) {
    if (left[index] !== right[index]) return false
  }
  return true
}

async function chooseAssetFilename(directory: string, stem: string, ext: string, bytes: Uint8Array): Promise<{ filename: string; exists: boolean }> {
  for (let suffix = 1; suffix <= 1000; suffix += 1) {
    const filename = suffix === 1 ? `${stem}${ext}` : `${stem}-${suffix}${ext}`
    try {
      const existing = await readFile(path.join(directory, filename))
      if (equalBytes(existing, bytes)) return { filename, exists: true }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { filename, exists: false }
      throw error
    }
  }
  return { filename: `${stem}-${randomUUID().slice(0, 8)}${ext}`, exists: false }
}

async function writeBytesAtomically(filename: string, bytes: Uint8Array): Promise<void> {
  const temporary = `${filename}.${randomUUID()}.tmp`
  try {
    await writeFile(temporary, bytes, { flag: 'wx' })
    await rename(temporary, filename)
  } finally {
    await unlink(temporary).catch(error => {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    })
  }
}

function markdownSnippet(filename: string, stem: string, isImage: boolean): string {
  const relativePath = `assets/${filename}`
  if (!isImage) return `[${filename}](${relativePath})`
  const alt = stem.replace(/[-_]+/g, ' ').trim() || filename
  return `![${alt}](${relativePath})`
}

export async function saveAsset(
  repositoryRoot: string,
  input: { filename: string; mimeType?: string; bytes: Uint8Array },
): Promise<SavedAsset> {
  if (input.bytes.byteLength === 0) throw new Error('Asset file is empty.')
  if (input.bytes.byteLength > MAX_ASSET_BYTES) {
    throw new Error('Asset exceeds the 10 MB upload limit.')
  }
  const { stem, ext, mime } = resolveExtension(input.filename, input.mimeType)
  const filesystem = GromaFileSystem.open(repositoryRoot)
  return filesystem.withAccess(async () => {
    const hadAssets = filesystem.exists('assets')
    const directory = filesystem.absolute('assets')
    await mkdir(directory, { recursive: true })
    const chosen = await chooseAssetFilename(directory, stem, ext, input.bytes)
    if (!chosen.exists) {
      await writeBytesAtomically(path.join(directory, chosen.filename), input.bytes)
    }
    if (!hadAssets) await filesystem.refreshIndex()
    const isImage = mime !== 'application/pdf'
    return {
      filename: chosen.filename,
      relativePath: `assets/${chosen.filename}`,
      mimeType: mime,
      size: input.bytes.byteLength,
      isImage,
      markdown: markdownSnippet(chosen.filename, stem, isImage),
    }
  })
}

function validAssetName(rawName: string): { filename: string; mime: string } | undefined {
  let decoded: string
  try {
    decoded = decodeURIComponent(rawName)
  } catch {
    return undefined
  }
  if (
    decoded === ''
    || decoded.startsWith('.')
    || decoded.includes('/')
    || decoded.includes('\\')
    || decoded.includes('..')
  ) return undefined
  const mime = MIME_BY_EXTENSION[path.posix.extname(decoded).toLowerCase()]
  return mime === undefined ? undefined : { filename: decoded, mime }
}

export async function readAsset(
  repositoryRoot: string,
  rawName: string,
): Promise<{ filename: string; mimeType: string; bytes: Uint8Array } | undefined> {
  const valid = validAssetName(rawName)
  if (valid === undefined) return undefined
  const filesystem = GromaFileSystem.find(repositoryRoot)
  if (filesystem === undefined) return undefined
  return filesystem.withRead(async () => {
    try {
      const bytes = await readFile(path.join(filesystem.absolute('assets'), valid.filename))
      return { filename: valid.filename, mimeType: valid.mime, bytes }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
      throw error
    }
  })
}

export async function assetGetResponse(
  repositoryRoot: string,
  rawName: string,
  fallbackRoots: readonly string[] = [],
): Promise<Response> {
  let asset = await readAsset(repositoryRoot, rawName)
  for (const candidate of fallbackRoots) {
    if (asset !== undefined) break
    if (candidate !== repositoryRoot) asset = await readAsset(candidate, rawName)
  }
  if (asset === undefined) return new Response('Asset not found', { status: 404 })
  const headers = new Headers({
    'Content-Type': asset.mimeType,
    'Content-Length': String(asset.bytes.byteLength),
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache',
  })
  if (asset.mimeType === 'image/svg+xml') headers.set('Content-Security-Policy', SVG_CSP)
  return new Response(Buffer.from(asset.bytes), { status: 200, headers })
}

async function extractUpload(request: Request): Promise<{ filename: string; mimeType?: string; bytes: Uint8Array }> {
  const contentType = request.headers.get('Content-Type') ?? ''
  if (contentType.includes('multipart/form-data')) {
    const form = await request.formData()
    const file = form.get('file')
    if (!(file instanceof Blob)) throw new Error('Upload requires a "file" field.')
    const filename = file instanceof File && file.name !== '' ? file.name : 'upload'
    return { filename, mimeType: file.type, bytes: new Uint8Array(await file.arrayBuffer()) }
  }
  const headerName = request.headers.get('X-Asset-Filename') ?? 'upload'
  return { filename: headerName, mimeType: contentType, bytes: new Uint8Array(await request.arrayBuffer()) }
}

export async function assetUploadResponse(repositoryRoot: string, request: Request): Promise<Response> {
  try {
    const upload = await extractUpload(request)
    const saved = await saveAsset(repositoryRoot, upload)
    return Response.json(saved, { status: 201 })
  } catch (error) {
    return new Response(error instanceof Error ? error.message : String(error), { status: 400 })
  }
}

const ASSET_REF_PATTERN = /(?:^|[\s([<"'])assets\/([A-Za-z0-9._-]+\.(?:png|jpe?g|gif|webp|svg|avif|pdf))(?=$|[\s)\]>#"'])/gi

export function referencedAssetNames(texts: readonly (string | undefined)[]): string[] {
  const found = new Set<string>()
  for (const text of texts) {
    if (!text) continue
    for (const match of text.matchAll(ASSET_REF_PATTERN)) {
      const valid = validAssetName(match[1]!)
      if (valid !== undefined) found.add(valid.filename)
    }
  }
  return [...found].sort()
}

export async function collectReferencedAssets(
  repositoryRoot: string,
  texts: readonly (string | undefined)[],
): Promise<ExportedAssetFile[]> {
  const names = referencedAssetNames(texts)
  const collected: ExportedAssetFile[] = []
  for (const name of names) {
    const asset = await readAsset(repositoryRoot, name)
    if (asset !== undefined) collected.push({ filename: asset.filename, bytes: asset.bytes })
  }
  return collected
}
