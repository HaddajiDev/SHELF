import { join } from 'node:path'
import { Worker } from 'node:worker_threads'
import { getLanguage } from '../../../shared/i18n'
import { dbPath } from '../db/database'
import type { Queries, QueryReply } from '../query/protocol'

type QueryResult = ReturnType<Queries[keyof Queries]>

let worker: Worker | undefined
let nextId = 0
const pending = new Map<number, { resolve: (result: QueryResult) => void; reject: (error: Error) => void }>()

function startWorker(): Worker {
  const thread = new Worker(join(__dirname, 'queries.js'), { workerData: { path: dbPath() } })
  const stop = (error: Error): void => {
    if (worker !== thread) return
    worker = undefined
    for (const request of pending.values()) request.reject(error)
    pending.clear()
  }
  thread.on('error', stop)
  thread.on('exit', () => stop(new Error('The library query worker stopped.')))
  thread.on('message', (reply: QueryReply) => {
    if (worker !== thread) return
    const request = pending.get(reply.id)
    pending.delete(reply.id)
    if ('error' in reply) request?.reject(new Error(reply.error))
    else request?.resolve(reply.result)
    if (pending.size === 0) thread.unref()
  })
  thread.unref()
  return thread
}

export function runQuery<K extends keyof Queries>(kind: K, input: Parameters<Queries[K]>[0]): Promise<ReturnType<Queries[K]>> {
  return new Promise((resolve, reject) => {
    const thread = worker ??= startWorker()
    const id = ++nextId
    pending.set(id, { resolve: (result) => resolve(result as ReturnType<Queries[K]>), reject })
    try {
      thread.ref()
      thread.postMessage({ id, kind, input, language: getLanguage() })
    } catch (e) {
      pending.delete(id)
      if (pending.size === 0) thread.unref()
      reject(e)
    }
  })
}
