import { parentPort, workerData } from 'node:worker_threads'
import { setLanguage } from '../../../shared/i18n'
import { getDb, openQueryDatabase } from '../db/connection'
import { queryDocuments } from '../services/documents'
import { search, searchPassages } from '../services/search'
import type { QueryReply, QueryRequest } from './protocol'

openQueryDatabase(workerData.path)

const execute = getDb().transaction((request: QueryRequest) => {
  switch (request.kind) {
    case 'documents': return queryDocuments(request.input)
    case 'search': return search(request.input)
    case 'passages': return searchPassages(request.input.documentId, request.input.q, request.input.offset)
  }
})

const port = parentPort!
port.on('message', (request: QueryRequest) => {
  let reply: QueryReply
  try {
    setLanguage(request.language)
    reply = { id: request.id, result: execute(request) }
  } catch (e) {
    reply = { id: request.id, error: e instanceof Error ? e.message : String(e) }
  }
  port.postMessage(reply)
})
