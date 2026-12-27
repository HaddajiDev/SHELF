import { app } from 'electron'
import Database from 'better-sqlite3'
import { existsSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { cp, mkdtemp, rm } from 'node:fs/promises'
import { dirname, isAbsolute, join } from 'node:path'
import { t as tx } from '../../../shared/i18n'
import { libraryDataDir, setLibraryDataDir } from '../paths'

interface Location {
  active?: string
  pending?: string
}

let location: Location = {}
const configPath = (): string => join(app.getPath('userData'), 'library-location.json')

export function loadStorageLocation(): void {
  const file = configPath()
  if (!existsSync(file)) return
  const saved = JSON.parse(readFileSync(file, 'utf8')) as Location
  location = {
    active: typeof saved.active === 'string' && isAbsolute(saved.active) ? saved.active : undefined,
    pending: typeof saved.pending === 'string' && isAbsolute(saved.pending) ? saved.pending : undefined
  }
  if (location.active) setLibraryDataDir(location.active)
}

function saveLocation(next: Location): void {
  const file = configPath()
  writeFileSync(file + '.tmp', JSON.stringify(next))
  renameSync(file + '.tmp', file)
  location = next
}

export function stageStorageMove(parent: string): boolean {
  const selected = realpathSync(parent)
  const current = realpathSync(libraryDataDir())
  const target = join(selected, 'Shelf Library')
  const compare = (path: string): string => process.platform === 'win32' ? path.toLowerCase() : path
  if (compare(selected) === compare(current) || compare(target) === compare(current)) return false
  if (existsSync(target)) throw new Error(tx('A Shelf Library folder already exists here. Choose another location.'))
  saveLocation({ active: location.active, pending: target })
  return true
}

/** Runs before watchers, indexers and the main database connection start. */
export async function applyStorageMove(): Promise<void> {
  const target = location.pending
  if (!target) return

  // Consume the request before copying so failed moves never loop at startup.
  saveLocation({ active: location.active })
  if (existsSync(target)) throw new Error(tx('A Shelf Library folder already exists here. Choose another location.'))
  const temporary = await mkdtemp(join(dirname(target), '.shelf-library-'))
  try {
    const source = libraryDataDir()
    const db = new Database(join(source, 'shelf.db'), { readonly: true, fileMustExist: true })
    try {
      await db.backup(join(temporary, 'shelf.db'))
    } finally {
      db.close()
    }

    for (const name of ['thumbnails', 'backgrounds']) {
      const directory = join(source, name)
      if (existsSync(directory)) await cp(directory, join(temporary, name), { recursive: true })
    }
    if (existsSync(target)) throw new Error(tx('A Shelf Library folder already exists here. Choose another location.'))
    renameSync(temporary, target)
    saveLocation({ active: target })
    setLibraryDataDir(target)
  } finally {
    await rm(temporary, { recursive: true, force: true })
  }
}
