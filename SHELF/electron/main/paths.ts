import { app } from 'electron'
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'

let libraryDir: string | undefined

export function libraryDataDir(): string {
  return libraryDir ?? app.getPath('userData')
}

export function setLibraryDataDir(dir: string): void {
  libraryDir = dir
  thumbs = null
}

let thumbs: string | null = null

export function thumbsDir(): string {
  if (!thumbs) {
    thumbs = join(libraryDataDir(), 'thumbnails')
    mkdirSync(thumbs, { recursive: true })
  }
  return thumbs
}

export function thumbPath(docId: number): string {
  return join(thumbsDir(), `${docId}.jpg`)
}

/** Location of pdf.js runtime data (fonts, cmaps, wasm) for the indexer worker. */
export function pdfjsDataDir(): string {
  return join(app.getAppPath(), 'node_modules', 'pdfjs-dist')
}
