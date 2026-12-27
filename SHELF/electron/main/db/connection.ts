import Database from 'better-sqlite3'

let db: Database.Database | null = null

export function setDatabase(instance: Database.Database | null): void {
  db = instance
}

export function openQueryDatabase(path: string): void {
  const instance = new Database(path, { readonly: true, fileMustExist: true })
  instance.pragma('busy_timeout = 5000')
  registerFunctions(instance)
  setDatabase(instance)
}

/** SQL functions Shelf's queries use. */
export function registerFunctions(instance: Database.Database): void {
  // Sort key that ignores case and accents ("Émile" sorts with "Emile"; NOCASE only folds ASCII).
  instance.function('fold', { deterministic: true }, (s: unknown) =>
    typeof s === 'string' ? s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase() : s
  )
}

export function currentDatabase(): Database.Database | null {
  return db
}

export function getDb(): Database.Database {
  if (!db) throw new Error('Database is not open')
  return db
}
